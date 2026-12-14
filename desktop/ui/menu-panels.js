(() => {
  'use strict';
  function create({menu,view,add,T,button,render,usageArea,pricing,workshop,overviewData}) {
    const panel=add(menu,'section','','dragon-subpage');
    panel.hidden=true;
    const back=button(panel,'back',home);
    back.className='dragon-back';
    const body=add(panel,'div','','dragon-panel-body');
    body.append(overviewData);
    const tokens=add(body,'section','','whale-token-usage');
    const ledger=button(body,'accountHistory',()=>WhaleUsageHistory.open());
    ledger.dataset.action='usage-history';
    body.append(usageArea);
    const budgets=add(body,'div','','dragon-budget');
    const library=add(body,'div','','dragon-status');
    add(library,'h3',()=>T('resourcesTitle'));
    library.append(workshop);
    const status=add(body,'div','','dragon-status');
    let current='',trigger,serial=0;
    function home() {
      ++serial;
      WhaleLegacyUsage.stop();
      panel.hidden=true;
      view.hidden=false;
      if (current && menu.classList.contains('dshwv-menu-open')) trigger?.focus({preventScroll:true});
      current='';
    }
    function show(name) {
      trigger=document.activeElement;
      current=name;
      view.hidden=true;
      panel.hidden=false;
      for (const n of body.children) n.hidden=true;
      body.scrollTop=0;
      back.focus({preventScroll:true});
      return ++serial;
    }
    function usage() {
      show('usage');
      overviewData.hidden=false;
      if (WhaleAccountView.mode==='subscription') {
        tokens.hidden=false;
        render();
      } else {
        ledger.hidden=false;
        usageArea.hidden=false;
        WhaleLegacyUsage.start();
      }
    }
    async function about() {
      const own=show('about');
      status.hidden=false;
      status.replaceChildren();
      add(status,'h3',()=>T('about'));
      try {
        const info=await WhaleApi.about();
        if (own!==serial) return;
        for (const [label,value] of [['version','v'+info.version],['channel',info.channel],
          ['location',info.location], [info.mode==='api'?'apiBalance':'subscription',info.status]]) {
          const row=add(status,'div','','whale-metric');
          add(row,'span',()=>T(label));
          add(row,'strong',()=>label==='version'?value:T('about_'+value));
        }
        button(status,'showStatus',()=>window.whaleDesktop?.command('status'));
      } catch { if (own===serial) add(status,'p',()=>T('readFailed')); }
    }
    function alerts(settings,commit) {
      if (WhaleAccountView.mode==='api') {
        show('budget');
        budgets.hidden=false;
        WhaleLegacyUsage.budgets(budgets);
        budgets.append(pricing);
        return;
      }
      const own=show('alerts');
      status.hidden=false;
      status.replaceChildren();
      add(status,'h3',()=>T('quotaAlert'));
      add(status,'p',()=>T('alertHelp'),'whale-dashboard-note');
      const fields={};
      for (const [key,label] of [['five','quota5h'],['week','quotaWeek']]) {
        const row=add(status,'div','','whale-metric');
        const input=fields[key]=add(row,'input');
        input.type='number';input.min=0;input.max=100;input.step=1;input.required=true;
        input.id='threshold-'+key;
        input.value=settings[key];
        const title=add(row,'label',()=>T(label)+' %');
        title.htmlFor=input.id;row.prepend(title);
      }
      const note=add(status,'p');
      const actions=add(status,'div','','dragon-actions');
      button(actions,'cancel',home);
      button(actions,'restoreDefaults',()=>{fields.five.value=fields.week.value=0;});
      const save=button(actions,'save',async()=>{
        if (!Object.values(fields).every(input=>input.reportValidity())) return;
        save.disabled=true;
        try {
          await commit({five:fields.five.valueAsNumber,week:fields.week.valueAsNumber});
          if (serial===own) home();
        } catch {note.textContent=T('storageFailed');save.disabled=false;}
      });
    }
    // Move the real workshop launch button, keeping its existing handler.
    function resources(manager) {
      show('resources');
      library.hidden=false;
      library.insertBefore(manager,workshop);
    }
    return {home,usage,alerts,about,resources,tokens,get current(){return current;}};
  }
  window.DragonPanels={create};
})();
