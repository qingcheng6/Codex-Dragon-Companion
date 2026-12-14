(() => {
  'use strict';
  // One stage per session. Only switching steps rebuilds the frame.
  let session;
  function detach(host) {
    if (session?.host !== host) return;
    cancelAnimationFrame(session.frame);
    window.WhaleMoney?.clearBindings(host);
    session = null;
  }
  function attach(host, onSelect, adapter, draft) {
    const account = WhaleAccountView;
    let step, stage, selected, styles, windows, example = true;
    const samples = [300,10080].map((mins,i) => ({
      windowDurationMins:mins, usedPercent:i ? 36 : 27, resetsAt:Date.now() + (i ? 172800000 : 7200000)
    }));
    const label = document.createElement('div');
    label.className = 'wb-caption';
    const mount = document.createElement('div');
    mount.className = 'wb-stage';
    host.append(label,mount);
    const current = session = {host, frame:0};
    const pick = event => {
      const node = event.target.closest('[data-module-uid]');
      if (!node) return;
      event.preventDefault();
      event.stopPropagation();
      onSelect(node.dataset.moduleUid);
    };
    mount.addEventListener('click', pick, true);
    mount.addEventListener('contextmenu', pick, true);
    function highlight() {
      for (const el of mount.querySelectorAll('[data-module-uid]')) {
        el.toggleAttribute('data-wb-active', el.dataset.moduleUid === selected.uid);
      }
    }
    function quota(target,uid) {
      account.renderQuotaBubble(target,windows || samples,undefined,uid,styles);
      for (const el of target.querySelectorAll('[data-module-uid]')) el.tabIndex = 0;
    }
    function caption() {
      const hasQuota = step.modules.some(m => m.type === 'codex-quota');
      label.textContent = WhaleI18n.t('panels.stylePreview') + (hasQuota && example ? ' · ' + WhaleI18n.t('panels.wbSample') : '');
    }
    function build() {
      WhaleMoney.clearBindings(mount);
      mount.replaceChildren();
      caption();
      const mods = step.modules;
      const single = mods.length === 1 && mods[0].type === 'codex-quota';
      const phrase = mods.length === 1 && ['random','text'].includes(mods[0].type) && account.mode === 'subscription' && draft.presentation === 'quota';
      if (single || phrase) {
        const cloud = document.createElement('section');
        cloud.className = 'whale-account-card whale-quota-open';
        mount.append(cloud);
        account.addClassicFrame(cloud, document.querySelector('.dshwv-root .dshwv-pop > svg')).classList.add('dshwv-pop-open');
        stage = document.createElement('div');
        stage.className = 'whale-quota-content';
        cloud.append(stage);
        if (single) quota(stage,mods[0].uid);
        else stage.dataset.phrase = 'true';
      } else {
        const holder = document.createElement('div');
        holder.className = 'dshwv-bubprev';
        mount.append(holder);
        adapter.preview(holder,mods);
        stage = holder.querySelector('.dshwv-text');
        for (const el of stage.querySelectorAll('[data-quota-host]')) quota(el,el.dataset.quotaHost);
      }
    }
    const rendered = new Map();
    function paint() {
      current.frame = 0;
      if (!stage || session !== current) return;
      for (const el of stage.querySelectorAll('[data-module-uid]')) {
        if (el.quotaDefaultUid) account.applyModuleStyle(el, styles);
      }
      for (const m of step.modules) {
        if (m.type === 'codex-quota') continue;
        const line = m.lines?.find(l => l.uid === selected.uid) || m.lines?.[0];
        const key = JSON.stringify([m,line?.uid,styles.master,styles.modules[m.uid],styles.modules[line?.uid]]);
        if (rendered.get(m.uid) === key) continue;
        rendered.set(m.uid,key);
        if (stage.dataset.phrase) {
          stage.querySelector('.whale-quota-phrase')?.remove();
          account.renderPhrase(stage,{text:selected.title,style:{...m,...line}},null,styles);
          continue;
        }
        const old = [...stage.querySelectorAll('[data-module-uid]')].find(el =>
          el.dataset.moduleUid === m.uid || m.lines?.some(l => l.uid === el.dataset.moduleUid));
        if (m.type === 'image') {
          if (old) {
            const src = '/dsh-whale/bubble-img.png?id=' + encodeURIComponent(m.imgId);
            if (old.getAttribute('src') !== src) old.src = src;
            if (m.imgScale) old.style.maxWidth = 'calc(var(--dshw-u) * ' + 540*m.imgScale + ')';
          }
          continue;
        }
        const content = line ? {txt:line.i18nKey ? WhaleI18n.t(line.i18nKey) : line.t,line} : adapter.content(m);
        const next = WhaleModuleStyle.blockOf(m,content,styles).el;
        if (old) { WhaleMoney.clearBindings(old); old.replaceWith(next); }
        else stage.append(next);
      }
      highlight();
      WhaleBubbleLayout.requestAll();
    }
    function update(item, selection, value, rebuild = false) {
      selected = selection;
      styles = value;
      if (item !== step || rebuild) {
        step = item;
        rendered.clear();
        build();
      }
      if (!current.frame) current.frame = requestAnimationFrame(paint);
    }
    WhaleApi.insights().then(data => {
      if (current !== session || !stage) return;
      const live = data.subscription?.windows || [];
      windows = samples.map(sample => live.find(w => w.windowDurationMins === sample.windowDurationMins && Number.isFinite(w.usedPercent)) || sample);
      example = windows.some(w => samples.includes(w));
      caption();
      if (!stage.dataset.phrase && stage.classList.contains('whale-quota-content')) quota(stage,step.modules[0].uid);
      for (const el of stage.querySelectorAll('[data-quota-host]')) quota(el,el.dataset.quotaHost);
      highlight();
    }).catch(() => {});
    return update;
  }
  window.WhaleStylePreview = { attach, detach };
})();
