(() => {
  'use strict';
  // Each preview belongs to its editor. Never move the live bubble or its controls.
  const previews = new Map();
  let frame = 0;

  function refresh() {
    frame = 0;
    for (const [host, entry] of previews) {
      if (!host.isConnected || !host.contains(entry.panel)) {
        previews.delete(host);
        continue;
      }
      if (!host.getClientRects().length) continue;
      const draft = entry.read();
      if (!draft) continue;
      const signature = JSON.stringify(draft);
      if (signature === entry.signature) continue;
      entry.signature = signature;
      entry.render(entry.stage, draft);
    }
  }

  function schedule() {
    if (previews.size && !frame) frame = requestAnimationFrame(refresh);
  }

  function detach(host) {
    const entry = previews.get(host);
    if (!entry) return;
    window.WhaleMoney?.clearBindings(entry.stage);
    entry.panel.remove();
    previews.delete(host);
  }

  function attach(host, read, render) {
    detach(host);
    const panel = document.createElement('section');
    panel.className = 'whale-style-preview';
    const label = document.createElement('div');
    label.className = 'whale-preview-label';
    window.WhaleI18n.bind(label, 'textContent', () => window.WhaleI18n.t('panels.stylePreview'));
    const stage = document.createElement('div');
    stage.className = 'whale-preview-stage';
    stage.inert = true;
    panel.append(label, stage);
    host.prepend(panel);
    host.scrollTop = 0;
    previews.set(host, { panel, stage, read, render });
    schedule();
  }

  // Font and gradient pickers are portaled to body. Read their committed draft
  // after the event handlers have run, even if the picker stops propagation.
  for (const type of ['input', 'change', 'click', 'focusin']) {
    document.addEventListener(type, schedule, true);
  }
  window.WhaleStylePreview = Object.freeze({ attach, detach, schedule });
})();
