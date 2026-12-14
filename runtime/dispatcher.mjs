import { bubbleStyles, assignIds } from './bubble-style.mjs';
import { createRequire } from 'node:module';
import { localizeResponse } from '../lib/i18n-response.mjs';
const { UiStateStore } = createRequire(import.meta.url)('../desktop/ui-state-store.cjs');
const { appearance } = createRequire(import.meta.url)('../desktop/appearance-settings.cjs');
const { loadCatalogs, savedLocale } = createRequire(import.meta.url)('../lib/i18n.cjs');
import fs from 'node:fs';
import path from 'node:path';
import { Readable, Writable } from 'node:stream';
import { ROOT, DATA_HOME, VERSION, readJson, writeJson } from './paths.mjs';
import { WhaleService } from './service.mjs';
import { SessionMonitor } from './session-monitor.mjs';
import { createWidgetHost } from '../lib/widget-host.mjs';
import { migrateData, stripRetiredModules } from './migration.mjs';
import { createFxService } from './fx.mjs';
import { MEDIA_POLICY } from '../lib/media-validation.mjs';
import { createInsightsService } from './insights.mjs';
import { pricingSchedule } from './pricing-schedule.mjs';
import { importWorkshop, exportWorkshop } from '../lib/workshop.mjs';

export const UI_ORIGIN = 'whale://widget';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.gif': 'image/gif', '.mp3': 'audio/mpeg' };
const uiRoot = path.join(ROOT, 'desktop', 'ui');
const uiFiles = new Map([['/', 'widget.html']]);
for (const entry of fs.readdirSync(uiRoot, { withFileTypes: true })) {
  if (entry.isFile() && /^[a-z0-9-]+\.(js|css|html)$/.test(entry.name)) {
    uiFiles.set('/' + entry.name, entry.name);
  }
}
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";
const jsonResult = (status, payload) => ({ status, headers: { 'content-type': 'application/json; charset=utf-8' }, body: Buffer.from(JSON.stringify(payload)) });

// Dispatch original resource handlers entirely in process; no HTTP listener exists.
export function createDispatcher({ dataDir = DATA_HOME, uiStore, service = null, monitor = true, autoRefresh = true, fetchImpl, fxFetchImpl = fetchImpl, onStop = () => {}, onShow = () => {}, statusInfo = () => ({}) } = {}) {
  fs.mkdirSync(dataDir, { recursive: true });
  migrateData(dataDir);
  const whale = service || new WhaleService({ dataDir, ...(fetchImpl ? { fetchImpl } : {}) });
  const fx = createFxService({ dataDir, ...(fxFetchImpl ? { fetchImpl: fxFetchImpl } : {}) });
  const insights = createInsightsService(whale.config);
  const displayModeFile = path.join(dataDir, 'display-mode.json');
  const displayMode = () => readJson(displayModeFile, {}).mode === 'api' ? 'api' : 'subscription';
  const routes = new Map(), effects = [];
  createWidgetHost(dataDir).apply({ whale, webServer: { register: r => { routes.set(r.path, r.handler); return () => routes.delete(r.path); }, tapIndex: () => () => {} }, effect: f => effects.push(f()) });
  const watcher = monitor ? new SessionMonitor(whale, { onQuota: insights.observe }) : null;
  watcher?.start();
  const timer = autoRefresh ? setInterval(() => { if (displayMode() === 'api') whale.getBalance().catch(() => {}); }, 60000) : null;
  timer?.unref();
  if (autoRefresh) {
    if (displayMode() === 'api') whale.getBalance().catch(() => {});
    fx.start().catch(() => {});
  }
  const catalogs = loadCatalogs(ROOT);
  const stateFile = path.join(dataDir, 'ui-state.json');
  const state = uiStore ?? new UiStateStore(stateFile);
  const buildVersion = readJson(path.join(ROOT, '.codex-plugin', 'plugin.json'), {}).version || VERSION;
  const buildRevision = readJson(path.join(ROOT, 'package.json'), {}).codexBuild || '';
  let closing = false, closeJob = null;

  async function dispatch(route, { method = 'GET', body = null, headers = {} } = {}) {
    const result = await run(route, { method, body, headers });
    if (route !== '/api/v1/bubbles/style' && (result.headers?.['content-type'] || result.headers?.['Content-Type'] || '').includes('application/json')) {
      try { const locale = headers['x-whale-locale'] || savedLocale(stateFile); result.body = Buffer.from(JSON.stringify(localizeResponse(JSON.parse(result.body.toString('utf8')), locale, catalogs))); } catch {}
    }
    result.headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': CSP, ...result.headers };
    return result;
  }
  async function run(route, { method, body, headers }) {
    try {
      if (closing) return jsonResult(503, { ok: false, error: '挂件正在退出，请稍后重新打开' });
      if (typeof route !== 'string' || !route.startsWith('/') || route.startsWith('//') || /[\\\x00-\x1f]/.test(route)) return jsonResult(400, { ok: false, error: '无效的本地操作' });
      const url = new URL(route, UI_ORIGIN);
      if (!['GET', 'POST', 'PUT', 'DELETE', 'HEAD'].includes(method)) return jsonResult(405, { ok: false });
      const bytes = body == null ? Buffer.alloc(0) : Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
      if (bytes.length > 32 * 1024 * 1024) return jsonResult(413, { ok: false, error: '导入文件过大' });
      const parsed = () => JSON.parse(bytes.toString('utf8') || '{}');
      if (url.pathname === '/api/v1/bubbles/style') {
        const fail = (status,code) => jsonResult(status,{ok:false,code,message:code,hint:'Reopen the editor and retry'});
        if (!['GET','PUT'].includes(method)) return fail(405,'METHOD_NOT_ALLOWED');
        const legacy = state.get()['dshw-quota-module-styles'];
        try {
          const input = method === 'PUT' ? parsed() : null;
          if (method === 'PUT') {
            if (!input?.expectedRevision || !Array.isArray(input.items) || !Array.isArray(input.lib) || !input.styles)
              return fail(400,'INVALID_BUBBLE');
            input.styles = bubbleStyles(input.styles);
            assignIds(input.items, input.styles);
          }
          const response = await run('/dsh-whale/bubble.json', { method, body:input, headers });
          if (response.status !== 200) return fail(response.status,response.status === 409 ? 'BUBBLE_CONFLICT' : 'BUBBLE_FAILED');
          const data = JSON.parse(response.body);
          const styles = bubbleStyles(data.config?.styles,legacy);
          if (data.config) assignIds(data.config.items, styles, data.config.styles ? null : legacy);
          return jsonResult(200,{...data,styles});
        } catch { return fail(400,'INVALID_BUBBLE'); }
      }
      if (url.pathname === '/api/display-mode') {
        if (method === 'GET') return jsonResult(200, {ok:true,mode:displayMode()});
        if (method !== 'POST') return jsonResult(405, {ok:false});
        const input=parsed();
        if (!['api','subscription'].includes(input.mode)) return jsonResult(400,{ok:false,error:'请选择 API 或会员订阅额度模式'});
        writeJson(displayModeFile,{version:1,mode:input.mode});
        return jsonResult(200,{ok:true,mode:input.mode});
      }
      if (url.pathname === '/api/v1/about') {
        if (method !== 'GET') return jsonResult(405,{ok:false,code:'READ_ONLY'});
        const mode=displayMode();
        let status='unknown';
        if (mode==='subscription') {
          const windows=(await insights.get().catch(()=>null))?.subscription?.windows || [];
          if (windows.length) status=windows.some(w=>w.stale || w.freshness==='stale')?'stale':'snapshot';
        } else {
          const context=whale.config.resolve();
          const latest=whale.newestBalanceSample?.(context,context.currency || 'USD');
          if (latest) status=latest.payload?.ok === false ? 'unavailable' : 'snapshot';
        }
        return jsonResult(200,{ok:true,version:buildVersion,channel:buildVersion.includes('-')?'preview':'stable',
          location:path.resolve(dataDir)===path.resolve(path.join(process.env.USERPROFILE || process.env.HOME || '', '.codex','whale-widget'))?'default':'custom',
          mode,status});
      }
      if (url.pathname === '/api/v1/quota-alerts') {
        const file=path.join(dataDir,'quota-alerts.json');
        if (method==='GET') return jsonResult(200,{ok:true,settings:readJson(file,{five:0,week:0})});
        if (method!=='PUT') return jsonResult(405,{ok:false,code:'METHOD_NOT_ALLOWED'});
        const {five,week}=parsed();
        if (![five,week].every(n=>Number.isInteger(n) && n>=0 && n<=100))
          return jsonResult(400,{ok:false,code:'INVALID_PERCENT',message:'Invalid threshold',hint:'0–100'});
        writeJson(file,{five,week});
        return jsonResult(200,{ok:true,settings:{five,week}});
      }
      if (url.pathname === '/api/insights' && method === 'GET') return jsonResult(200, await insights.get());
      if (url.pathname === '/api/usage-scopes' && method === 'GET') return jsonResult(200, whale.usageScopes());
      if (url.pathname === '/api/account-notices') return method === 'GET' ? jsonResult(200, whale.accountNotices()) : jsonResult(405, {ok:false});
      if (url.pathname === '/api/account-notices/ack') return method === 'POST' ? jsonResult(200, whale.ackAccountNotices(parsed().ids)) : jsonResult(405, {ok:false});
      if (url.pathname === '/api/pricing' && method === 'GET') return jsonResult(200, {ok:true,...pricingSchedule(whale.config.resolve())});
      if (url.pathname === '/api/workshop/export' && method === 'GET') return jsonResult(200, exportWorkshop(dataDir));
      if (url.pathname === '/api/workshop/import' && method === 'POST') return jsonResult(200, importWorkshop(dataDir, parsed()));
      if (url.pathname === '/api/status' && method === 'GET') return jsonResult(200, { ok: true, version: VERSION, buildVersion, buildRevision, transport: 'local-ipc', webpage: false, provider: whale.config.publicInfo(), monitor: watcher?.status() || { watching: 0, activeTurns: 0 }, dataDir, ...statusInfo() });
      if (url.pathname === '/api/config') {
        if (method === 'GET') return jsonResult(200, { ok: true, ...whale.config.settingsInfo() });
        if (method === 'PUT') { whale.config.save(parsed()); return jsonResult(200, { ok: true, ...whale.config.settingsInfo() }); }
        return jsonResult(405, { ok: false });
      }
      if (url.pathname === '/api/fx/usd-cny') {
        if (method !== 'GET') return jsonResult(405, { ok: false });
        const manual = url.searchParams.get('refresh') === '1';
        try { return jsonResult(200, { ok: true, ...await fx.get(manual ? { force: true, reason: 'manual' } : {}) }); }
        catch (error) {
          const metadata = {};
          for (const key of ['cooldownRemainingMs', 'retryAfterMs']) if (Number.isFinite(error?.[key]) && error[key] >= 0) metadata[key] = error[key];
          for (const key of ['checkedAt', 'retrievedAt', 'nextDailyCheckAt']) if (error?.[key] === null || typeof error?.[key] === 'string' && Number.isFinite(Date.parse(error[key]))) metadata[key] = error[key];
          if (typeof error?.stale === 'boolean') metadata.stale = error.stale;
          return jsonResult(503, { ok: false, error: error?.message || '汇率暂时无法读取，请稍后重试', ...metadata });
        }
      }
      if (url.pathname === '/api/media-policy') {
        if (method !== 'GET') return jsonResult(405, { ok: false });
        return jsonResult(200, { ok: true, policy: MEDIA_POLICY });
      }
      if (url.pathname === '/api/v1/settings' && method === 'GET') {
        return jsonResult(200, { ok:true, schemaVersion:1, appearance:appearance(state.get()) });
      }
      if (url.pathname === '/api/ui-state') {
        if (method === 'GET') return jsonResult(200, { ok: true, values: state.get() });
        if (method === 'PUT') {
          const input = parsed();
          if (!input || Array.isArray(input) || typeof input !== 'object') return jsonResult(400, { ok: false });
          state.set(input);
          await state.flush(); return jsonResult(200, { ok: true });
        }
        return jsonResult(405, { ok: false });
      }
      if (url.pathname === '/api/show' && method === 'POST') { onShow(); return jsonResult(200, { ok: true, desktop: 'shown' }); }
      if (url.pathname === '/api/stop' && method === 'POST') { setTimeout(onStop, 100); return jsonResult(200, { ok: true }); }
      if (url.pathname === '/i18n-catalogs.js' && ['GET','HEAD'].includes(method)) return { status: 200, headers: { 'content-type': MIME['.js'] }, body: method === 'HEAD' ? Buffer.alloc(0) : Buffer.from('window.WhaleI18nCatalogs=' + JSON.stringify(catalogs).replace(/</g, '\\u003c') + ';') };
      let file;
      if (uiFiles.has(url.pathname)) file = path.join(uiRoot, uiFiles.get(url.pathname));
      else if (url.pathname.startsWith('/assets/')) {
        const name = decodeURIComponent(url.pathname.slice(8));
        if (!/^[A-Za-z0-9_.-]+$/.test(name) || !MIME[path.extname(name)]) return jsonResult(404, { ok: false });
        file = path.join(ROOT, 'assets', name);
      }
      if (file) return ['GET', 'HEAD'].includes(method) ? { status: 200, headers: { 'content-type': MIME[path.extname(file)] }, body: method === 'HEAD' ? Buffer.alloc(0) : fs.readFileSync(file) } : jsonResult(405, { ok: false });
      const handler = routes.get(url.pathname);
      if (!handler) return jsonResult(404, { ok: false, error: '未找到此功能' });
      if (/(?:role-pin|role-delete|bubble-img-upload)\.json$/.test(url.pathname) && !['POST', 'PUT'].includes(method)) return jsonResult(405, { ok: false });
      if (url.pathname === '/dsh-whale/bubble.json' && ['POST', 'PUT'].includes(method)) body = Buffer.from(JSON.stringify(stripRetiredModules(parsed())));
      const requestBytes = Buffer.isBuffer(body) ? body : bytes;
      const req = Readable.from(requestBytes.length ? [requestBytes] : []);
      Object.assign(req, { url: route, method, headers: { 'content-type': 'application/json', ...headers } });
      return await new Promise((resolve, reject) => {
        const chunks = [], responseHeaders = {};
        const res = new Writable({ write(chunk, _enc, done) { chunks.push(Buffer.from(chunk)); done(); } });
        res.statusCode = 200; res.headersSent = false;
        res.setHeader = (name, value) => { responseHeaders[name.toLowerCase()] = String(value); };
        res.writeHead = (status, h = {}) => { res.statusCode = status; res.headersSent = true; for (const [k, v] of Object.entries(h)) res.setHeader(k, v); return res; };
        res.on('finish', () => resolve({ status: res.statusCode, headers: responseHeaders, body: Buffer.concat(chunks) }));
        req.on('error', reject); res.on('error', reject);
        Promise.resolve(handler(req, res)).catch(reject);
      });
    } catch (error) {
      const code = error instanceof SyntaxError ? 'INVALID_JSON' : 'REQUEST_FAILED';
      return jsonResult(400, { ok: false, code, error: '操作失败，请检查设置或导入文件' });
    }
  }
  function close() {
    if (closeJob) return closeJob;
    closing = true; clearInterval(timer);
    closeJob = (async () => {
      const failures = [];
      insights.close();
      if (!uiStore) await state.flush().catch(error => failures.push(error));
      try { await fx.close(); } catch (error) { failures.push(error); }
      try { await watcher?.stop({ timeoutMs: 1200 }); } catch (error) { failures.push(error); }
      try { await whale.close?.({ timeoutMs: 3000 }); } catch (error) { failures.push(error); }
      for (const effect of effects.splice(0)) {
        try { if (typeof effect === 'function') await effect(); else await effect?.close?.(); }
        catch (error) { failures.push(error); }
      }
      if (failures.length) throw new AggregateError(failures, '部分挂件组件未能正常关闭');
    })();
    return closeJob;
  }
  return { dispatch, whale, watcher, close };
}
