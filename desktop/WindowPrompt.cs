
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows.Automation;

public static class WhalePromptProbe
{
    private static readonly string[] Approvals = { "待审批", "Waiting for approval", "Awaiting approval", "Needs approval" };
    private static readonly string[] Questions = { "等待输入", "正在等待你的回答", "Waiting for input", "Waiting for your answer" };
    private static readonly string[] AllowOnce = { "允许一次", "Allow once" };
    private static readonly string[] Deny = { "拒绝", "不允许", "Deny", "Don't allow" };
    private static readonly string[] Review = { "审批选项", "Approval options" };
    private static Task<string> pending;
    private static long requestedWindow;
    private static long resultWindow;
    private static string result = "";
    private static DateTime start;
    private static DateTime sampled;

    private static bool Contains(IEnumerable<string> names, IEnumerable<string> expected)
    {
        var available = new HashSet<string>(names, StringComparer.OrdinalIgnoreCase);
        return available.Overlaps(expected);
    }

    public static string Classify(IEnumerable<string> statuses, IEnumerable<string> buttons)
    {
        if (Contains(statuses, Approvals) ||
            (Contains(buttons, AllowOnce) && (Contains(buttons, Deny) || Contains(buttons, Review))))
            return "approval";
        return Contains(statuses, Questions) ? "question" : "";
    }

    private static Condition ByName(IEnumerable<string> names)
    {
        var conditions = new List<Condition>();
        foreach (string name in names)
            conditions.Add(new PropertyCondition(AutomationElement.NameProperty, name, PropertyConditionFlags.IgnoreCase));
        return new OrCondition(conditions.ToArray());
    }

    private static string Probe(long handle)
    {
        try
        {
            var host = AutomationElement.FromHandle(new IntPtr(handle));
            if (host == null) return "";
            var statusNames = new List<string>(Approvals);
            statusNames.AddRange(Questions);
            var buttonNames = new List<string>(AllowOnce);
            buttonNames.AddRange(Deny);
            buttonNames.AddRange(Review);
            var visible = new PropertyCondition(AutomationElement.IsOffscreenProperty, false);
            var statusRole = new OrCondition(
                new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.StatusBar),
                new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Image),
                new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Group),
                new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Text));
            var statusCondition = new AndCondition(visible, statusRole, ByName(statusNames));
            var buttonCondition = new AndCondition(visible, ByName(buttonNames),
                new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button),
                new PropertyCondition(AutomationElement.IsEnabledProperty, true));
            var cache = new CacheRequest();
            cache.Add(AutomationElement.NameProperty);
            var statuses = new List<string>();
            var buttons = new List<string>();
            using (cache.Activate())
            {
                foreach (AutomationElement entry in host.FindAll(TreeScope.Descendants, statusCondition))
                    statuses.Add(entry.Cached.Name);
                foreach (AutomationElement entry in host.FindAll(TreeScope.Descendants, buttonCondition))
                    buttons.Add(entry.Cached.Name);
            }
            return Classify(statuses, buttons);
        }
        catch { return ""; }
    }

    // The accessibility provider runs independently of the window follower. A slow or
    // unavailable provider is ignored, and a result is never reused for another window.
    public static string Observe(long handle)
    {
        var now = DateTime.UtcNow;
        if (pending != null && pending.IsCompleted)
        {
            result = pending.Result;
            resultWindow = requestedWindow;
            sampled = now;
            pending = null;
        }
        if (handle == 0)
        {
            resultWindow = 0;
            return "";
        }
        if (pending == null && (now - start).TotalMilliseconds >= 1500)
        {
            requestedWindow = handle;
            start = now;
            pending = Task.Run(() => Probe(handle));
        }
        return resultWindow == handle && (now - sampled).TotalSeconds < 4 ? result : "";
    }
}
