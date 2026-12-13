import { spawnSync } from 'node:child_process';
import { bridgeRequest } from '../runtime/bridge.mjs';
import path from 'node:path';
import { VERSION, ROOT, DATA_HOME, readJson } from '../runtime/paths.mjs';
const expectedBuild = readJson(path.join(ROOT, '.codex-plugin/plugin.json'), {}).version;
let verified=false;
let verifiedByStatus=false;
// A Windows task may run at a different integrity level from its installer.
// Only accept a fresh readiness report from this exact runtime instance.
function freshDesktopStatus() {
  const runtime = readJson(path.join(DATA_HOME, 'runtime.json'), {});
  const status = readJson(path.join(DATA_HOME, 'visibility-status.json'), {});
  const age = Date.now() - Date.parse(status.at);
  if (!runtime.instanceId || runtime.instanceId !== status.instanceId || !status.ready ||
      runtime.version !== VERSION || VERSION !== expectedBuild || !(age >= 0 && age < 15000) ||
      !Number.isSafeInteger(runtime.pid) || runtime.pid <= 0) return false;
  const powershell = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const check = spawnSync(powershell, ['-NoProfile', '-NonInteractive', '-Command',
    'Get-Process -ErrorAction Stop -Id ' + runtime.pid + ' | Select-Object -ExpandProperty ProcessName'
  ], { windowsHide:true, timeout:3000, encoding:'utf8' });
  return check.status === 0 && check.stdout.trim().toLowerCase() === 'electron';
}
// Cold native compilation and Electron startup can exceed eight seconds on
// a busy Windows host; keep a bounded readiness wait.
for(let attempt=0;attempt<60;attempt++) {
  try { const s=await bridgeRequest('/api/status',{timeoutMs:1500}); if(s.ok && s.version===VERSION && s.buildVersion===expectedBuild && s.rendererReady){verified=true;break;} } catch (error) {
    if (process.platform === 'win32' && ['EPERM', 'EACCES'].includes(error.code) && freshDesktopStatus()) {
      verified = verifiedByStatus = true;
      break;
    }
  }
  await new Promise(resolve=>setTimeout(resolve,500));
}
if(!verified && process.argv.includes('--allow-idle')) {
  const follow=readJson(path.join(DATA_HOME,'follow-state.json'),{}),config=readJson(path.join(DATA_HOME,'follow-config.json'),{});
  if(config.mode==='follow-codex' && follow.state?.hostAlive===false && Date.now()-Date.parse(follow.at)<10000) {verified=true;process.stdout.write('No Codex window: fresh supervisor is waiting for the host.\n');}
}
if(!verified){process.stderr.write('Desktop runtime is not ready or its build does not match. If the widget was paused, explicitly open it before retrying. Installation is not yet verified; keep the rollback receipt.\n');process.exitCode=1;}
else if (verifiedByStatus) process.stdout.write('Desktop instance and renderer verified through fresh local status. IPC access restricted.\n');
else process.stdout.write('Desktop runtime is reachable and version matches.\n');
