(() => {
  'use strict';
  const T = (key, params) => globalThis.WhaleI18n?.t('panels.' + key, params) ?? key;
  const B = (el, prop, read) => globalThis.WhaleI18n?.bind(el, prop, read) ?? (el[prop] = read());
  const M = value => globalThis.WhaleI18n?.message(value) ?? String(value ?? '');
  function text(parent, tag, value) { const el = document.createElement(tag); B(el, 'textContent', typeof value === 'function' ? value : () => value); parent.append(el); return el; }
  function time(value) { if (!value) return T('unknown'); const d = new Date(typeof value === 'number' && value < 1e12 ? value * 1000 : value); return Number.isFinite(d.getTime()) ? window.WhaleI18n.date(d) : T('unknown'); }
  function open() {
    const dialog = document.createElement('dialog'); dialog.className = 'whale-v3-dialog';
    text(dialog, 'h2', () => (window.WhaleAccountView?.mode==='subscription'?T('memberDetails'):T('peakTitle'))); const content = document.createElement('div'); dialog.append(content);
    const actions = document.createElement('div'); actions.className = 'dialog-actions'; const refresh = text(actions, 'button', () => (T('refresh'))), close = text(actions, 'button', () => (T('close'))); dialog.append(actions);
    let generation = 0;
    async function load() {
      const own = ++generation; refresh.disabled = true; content.replaceChildren(); text(content, 'p', () => (T('loading')));
      try {
        const data = await window.WhaleApi.insights().catch(() => { throw Error(T('quotaUnavailable')); });
        if (own !== generation || !dialog.isConnected) return; content.replaceChildren(); const sub = data.subscription || {};
        if(window.WhaleAccountView?.mode!=='subscription') {
          const p=data.pricing||{};
          if(p.visible){text(content,'p', () => (p.phase==='peak'?T('peak'):p.phase==='off-peak'?T('offPeak'):T('rulesPending')));text(content,'p', () => (T('nextChange',{date:time(p.nextChangeAt)})));text(content,'p', () => (M(p.note)));}
          else text(content,'p', () => (T('noPeak')));
          return;
        }
        window.WhaleAccountView.renderQuotaWindows(content, sub.windows);
      } catch (error) { if (own === generation) { content.replaceChildren(); text(content, 'p', () => (M(error.message) || T('readFailed'))); } }
      finally { if (own === generation) refresh.disabled = false; }
    }
    refresh.onclick = load; close.onclick = () => dialog.close(); dialog.onclose = () => { generation++; dialog.remove(); }; document.body.append(dialog); dialog.showModal(); load();
  }
  const menu = document.querySelector('.dshwv-menu');
  if (menu) {
    const container = menu.querySelector('.dshwv-menu-root') || menu.firstElementChild || menu;
    const row = document.createElement('div'); row.className = 'dshwv-menu-row';
    row.dataset.menuItem='feedback';
    const feedback = text(row, 'button', () => T('soundFeel'));
    feedback.className = 'dshwv-sound';
    feedback.onclick = () => window.WhaleFeedback.open();
    container.append(row);
    const pricing = text(row,'button',()=>T('pricingPeriods'));
    pricing.className='dshwv-sound';
    pricing.onclick=open;
    let revision=0;
    async function syncPricing() {
      const own=++revision;
      pricing.hidden=true;
      if (window.WhaleAccountView?.mode !== 'api') return;
      try {
        const data=await fetch('/api/pricing').then(r=>r.json());
        if (revision===own) pricing.hidden=!data.visible;
      } catch {}
    }
    syncPricing();
    window.addEventListener('whale-account-view',syncPricing);
  }
  window.addEventListener('whale-open-insights', open);
})();
