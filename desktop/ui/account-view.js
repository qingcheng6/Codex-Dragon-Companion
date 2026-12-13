(() => {
  'use strict';
  const T = (key, params) => globalThis.WhaleI18n?.t('panels.' + key, params) ?? key;
  const B = (el, prop, read) => globalThis.WhaleI18n?.bind(el, prop, read) ?? (el[prop] = read());
  const M = value => globalThis.WhaleI18n?.message(value) ?? String(value ?? '');
  const N = value => globalThis.WhaleI18n?.number(value) ?? String(value);
  const validMode = value => value === 'api' || value === 'subscription';
  const number = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
  const percent = value => globalThis.WhaleI18n?.number(value, { maximumFractionDigits: 1 }) ?? String(Math.round(value * 10) / 10);
  function windowText(item) {
    const used = number(item.usedPercent);
    if (used === null) return T('quotaUnknown');
    return T('quotaUsage', { used: percent(used), remaining: percent(Math.max(0, 100 - used)), stale: item.stale ? T('snapshotStale') : '' });
  }
  function tokenText(value) { const n = number(value); return n === null ? T('noRecords') : T(n === 1 ? 'tokenCountOne' : 'tokenCountOther', { count: N(n) }); }
  function quotaLabel(item) { return item.windowDurationMins === 300 ? T('quota5h') : item.windowDurationMins === 10080 ? T('quotaWeek') : M(item.label) || T('quotaWindow'); }
  function noticeText(value) {
    if (!value || value.notify === false) return '';
    return number(value.tokens) === null ? T('turnNoTokens') : T('turnLocalTokens', { tokens: tokenText(value.tokens) });
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { validMode, windowText, tokenText, noticeText, quotaLabel };
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const key = 'dshw-account-view';
  const resetKey = 'dshw-quota-reset-format';
  const motionKey = 'dshw-quota-motion';
  const resetFormats = [['countdown', 'quotaResetCountdown'], ['exact', 'quotaResetExact'], ['both', 'quotaResetBoth']];
  const preferences = document.documentElement;
  function setResetFormat(value) { preferences.dataset.quotaResetFormat = value; }
  setResetFormat('countdown');
  preferences.dataset.quotaMotion = 'on';
  try { if (localStorage.getItem(motionKey) === 'off') preferences.dataset.quotaMotion = 'off'; } catch {}
  try {
    const saved = localStorage.getItem(resetKey);
    if (resetFormats.some(([value]) => value === saved)) setResetFormat(saved);
  } catch {}
  let mode = 'subscription', card = null, content = null, root = null, generation = 0, switching = false;
  let modeButtons = [], status = null, modeRevision = 0;
  let phraseSource = () => [], previousPhrase = null, styleEditor = null;
  const styleKey = 'dshw-quota-module-styles';
  const presentationKey = 'dshw-bubble-presentation';
  let classicQueue = false;
  try { classicQueue = localStorage.getItem(presentationKey) === 'classic'; } catch {}
  const defaultModuleStyles = {
    "five-hours-label": {
      "size": 50,
      "bold": true,
      "rgb": "candy",
      "color": ""
    },
    "five-hours": {
      "size": 46,
      "bold": true,
      "rgb": "candy",
      "color": ""
    },
    "week": {
      "size": 30,
      "bold": true,
      "rgb": "ink",
      "color": ""
    }
  };
  let moduleStyles = {};
  try { moduleStyles = JSON.parse(localStorage.getItem(styleKey)) || {}; } catch {}
  let prompt = '', restoreQuotaAfterPrompt = false;
  let advanceSequence = null, dismissSequence = null;
  try { const saved = localStorage.getItem(key); if (validMode(saved)) mode = saved; } catch {}
  function text(parent, tag, value) { const el = document.createElement(tag); if (value !== '' && value != null) B(el, 'textContent', typeof value === 'function' ? value : () => value); parent.append(el); return el; }
  function quotaDeadline(value) {
    if (!value) return null;
    const ms = new Date(typeof value === 'number' && value < 1e12 ? value * 1000 : value).getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  function quotaCountdown(deadline) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return T('quotaResetDue');
    const [unit, size] = remaining >= 86400000 ? ['day', 86400000] : remaining >= 3600000 ? ['hour', 3600000] : ['minute', 60000];
    const format = new Intl.RelativeTimeFormat(window.WhaleI18n.locale, { style: 'short' });
    return T('quotaResetRelative', { time: format.format(Math.ceil(remaining / size), unit) });
  }
  function updateCountdowns() {
    for (const el of document.querySelectorAll('[data-quota-deadline]')) {
      if (!el.getClientRects().length) continue;
      const next = quotaCountdown(Number(el.dataset.quotaDeadline));
      if (el.textContent !== next) el.textContent = next;
    }
  }
  const quotaDurations = [300, 10080];
  const quotaBubbleFields = {
    300: { period:'five-hours', title:'quotaBubbleFiveHoursRemaining', titleStyle:'quotaStyleFiveHoursTitle', titleSize:12, percentStyle:'quotaStyleFiveHoursPercent', percentSize:46 },
    10080: { period:'week', title:'quotaBubbleWeekRemaining', titleStyle:'quotaStyleWeekTitle', titleSize:10, percentStyle:'quotaStyleWeekPercent', percentSize:30 }
  };
  function addQuotaReset(parent, item, compact = false) {
    const deadline = quotaDeadline(item?.resetsAt);
    if (deadline === null) return false;
    const reset = text(parent, compact ? 'button' : 'small', ''); reset.className = 'whale-quota-reset';
    if (compact) {
      reset.type = 'button';
      B(reset, 'title', () => T('quotaResetToggle'));
      B(reset, 'aria-description', () => T('quotaResetToggle'));
      reset.onclick = () => {
        if (reset.dataset.quotaDisplay) delete reset.dataset.quotaDisplay;
        else reset.dataset.quotaDisplay = preferences.dataset.quotaResetFormat === 'countdown' ? 'exact' : 'countdown';
        updateCountdowns();
      };
    }
    const countdown = text(reset, 'span', () => quotaCountdown(deadline));
    countdown.className = 'whale-quota-countdown'; countdown.dataset.quotaDeadline = deadline;
    const compactDate = { year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'2-digit', hourCycle:'h23' };
    const exact = text(reset, 'time', () => {
      const date = window.WhaleI18n.date(deadline, compact ? compactDate : undefined);
      return compact ? date : T('resetAt', { date });
    });
    exact.className = 'whale-quota-exact'; exact.dateTime = new Date(deadline).toISOString();
    return true;
  }
  function renderQuotaWindows(container, windows = [], fallback = 'quotaUnknown') {
    container.replaceChildren();
    for (const duration of quotaDurations) {
      const item = windows.find(window => window.windowDurationMins === duration);
      const label = () => quotaLabel({ windowDurationMins: duration });
      const used = number(item?.usedPercent);
      const row = text(container, 'section', ''); row.className = 'whale-quota-row';
      const heading = text(row, 'header', ''); heading.className = 'whale-quota-heading';
      text(heading, 'strong', label);
      addQuotaReset(heading, item);
      const bar = text(row, 'div', ''); bar.className = 'whale-quota-bar';
      if (used === null) {
        const status = text(bar, 'span', () => T(item ? 'quotaUnknown' : fallback));
        status.className = 'whale-quota-placeholder';
        continue;
      }
      const remaining = Math.max(0, 100 - used);
      bar.style.setProperty('--whale-quota-remaining', remaining + '%');
      const progress = text(bar, 'progress', '');
      progress.max = 100; progress.value = remaining;
      B(progress, 'aria-label', () => label());
      B(progress, 'aria-valuetext', () => windowText(item));
      const values = text(bar, 'span', ''); values.className = 'whale-quota-values';
      values.setAttribute('aria-hidden', 'true');
      text(values, 'span', () => T('quotaBarRemaining', { value: percent(remaining) }));
      text(values, 'span', () => T('quotaBarUsed', { value: percent(used) }));
      if (item.stale) {
        const stale = text(heading, 'span', () => T('quotaStaleShort'));
        stale.className = 'whale-quota-stale';
        B(stale, 'title', () => T('staleQuota'));
      }
    }
  }
  function applyModuleStyle(el) {
    const base = el.quotaBaseStyle || {};
    const saved = moduleStyles[el.dataset.quotaStyleKey] || {};
    const style = { ...base, ...defaultModuleStyles[el.dataset.quotaStyleKey], ...saved };
    if (el.quotaText) B(el, 'textContent', () => typeof style.text === 'string' ? style.text : el.quotaText());
    el.style.fontFamily = style.fontFamily || '';
    el.style.fontWeight = style.bold === undefined ? '' : style.bold ? '870' : '500';
    el.style.fontStyle = style.italic ? 'italic' : '';
    el.style.textDecoration = style.ul ? 'underline' : '';
    const size = number(style.size);
    el.style.fontSize = size && size !== el.quotaDefaultSize ? 'min(' + Math.min(size, 50) + 'px, var(--whale-module-limit, 23cqi))' : '';
    const solid = style.color && CSS.supports('color', style.color) ? style.color : '';
    el.style.setProperty('--whale-module-solid', solid);
    const gradient = style.rgb && styleEditor?.gradient(style.rgb);
    const hasGradient = !!gradient && gradient !== 'none';
    el.classList.toggle('whale-module-rgb', hasGradient);
    el.toggleAttribute('data-quota-ink', hasGradient && style.rgb === 'ink');
    el.style.setProperty('--whale-module-gradient', hasGradient ? gradient : '');
    const background = style.bgRgb && styleEditor?.gradient(style.bgRgb);
    const paint = el.parentElement;
    paint.style.background = background && background !== 'none' ? background : style.bg && CSS.supports('color', style.bg) ? style.bg : '';
    paint.classList.toggle('whale-module-painted', !!paint.style.background);
  }
  function attachModuleStyle(el, key, defaultSize, label, base = {}, getText = null) {
    el.dataset.quotaStyleKey = key;
    el.quotaDefaultSize = defaultSize;
    el.quotaBaseStyle = base;
    el.quotaText = getText;
    el.addEventListener('contextmenu', event => {
      if (!styleEditor) return;
      event.preventDefault(); event.stopPropagation();
      editModuleStyle(key, el, defaultSize, label, base, getText);
    });
    applyModuleStyle(el);
  }
  function renderStylePreview(stage, phrase) {
    stage.classList.add('whale-preview-quota');
    if (phrase) {
      const view = text(stage, 'div', '');
      view.className = 'whale-quota-phrase';
      const paint = text(view, 'span', '');
      paint.className = 'whale-module-paint';
      const line = text(paint, 'strong', phrase.getText);
      line.className = 'whale-quota-phrase-text';
      attachModuleStyle(line, phrase.key, 22, 'quotaStylePhrase', phrase.base, phrase.getText);
      return;
    }
    const now = Date.now();
    renderQuotaBubble(stage, [
      { windowDurationMins:300, usedPercent:54, resetsAt:now + 15 * 60000 },
      { windowDurationMins:10080, usedPercent:64, resetsAt:now + 2 * 86400000 }
    ]);
  }
  function editModuleStyle(key, anchor, defaultSize, label, base = {}, getText = null) {
    if (!styleEditor) return;
    const inherited = { ...base };
    delete inherited.text;
    const originalText = getText?.();
    const draft = { size:defaultSize, bold:true, ...inherited, ...defaultModuleStyles[key], ...moduleStyles[key], type:"quota" };
    if (getText) draft.text = moduleStyles[key]?.text ?? originalText;
    const apply = (value) => {
      const next = { ...moduleStyles };
      if (value) {
        const style = { ...value }; delete style.type;
        if (!getText || style.text === originalText || !style.text?.trim()) delete style.text;
        next[key] = style;
      } else delete next[key];
      try { localStorage.setItem(styleKey, JSON.stringify(next)); } catch { window.whaleToast?.(T('storageFailed')); return; }
      moduleStyles = next;
      for (const el of document.querySelectorAll('[data-quota-style-key]')) {
        if (el.dataset.quotaStyleKey === key) applyModuleStyle(el);
      }
    };
    styleEditor.open(draft, { anchor, title:T(label), resetLabel:T("quotaModuleReset"),
      preview:stage => renderStylePreview(stage, getText ? { key, base, getText } : null),
      allowText:!!getText, onChange:apply, onReset:() => apply(null) });
  }
  function appendQuotaStyleControls(container) {
    for (const duration of quotaDurations) {
      const field = quotaBubbleFields[duration];
      for (const [key, size, label] of [
        [field.period + '-label', field.titleSize, field.titleStyle],
        [field.period, field.percentSize, field.percentStyle]
      ]) {
        const button = text(container, 'button', () => T(label)); button.type = 'button';
        button.dataset.quotaStyleControl = key;
        button.onclick = () => editModuleStyle(key, button, size, label);
      }
    }
  }
  function renderQuotaBubble(container, windows = [], fallback = 'quotaBubbleUnavailable') {
    const resetDisplays = new Map();
    for (const previous of container.querySelectorAll('.whale-quota-summary-row')) {
      const display = previous.querySelector('[data-quota-display]')?.dataset.quotaDisplay;
      if (display) resetDisplays.set(previous.dataset.period, display);
    }
    container.replaceChildren();
    const details = text(container, 'div', ''); details.className = 'whale-quota-summary';
    for (const duration of quotaDurations) {
      const field = quotaBubbleFields[duration];
      const { period } = field;
      const item = windows.find(window => window.windowDurationMins === duration);
      const used = number(item?.usedPercent);
      const remaining = used === null ? null : Math.max(0, 100 - used);
      const row = text(details, 'section', ''); row.className = 'whale-quota-summary-row';
      row.dataset.period = period;
      const titlePaint = text(row, 'span', '');
      titlePaint.className = 'whale-module-paint whale-quota-summary-heading';
      const title = text(titlePaint, 'strong', () => T(field.title));
      title.className = 'whale-quota-summary-label';
      attachModuleStyle(title, period + '-label', field.titleSize, field.titleStyle);
      const paint = text(row, 'span', ''); paint.className = 'whale-module-paint';
      const value = text(paint, 'strong', () => remaining === null ? '—' : T('quotaPercent', { value: percent(remaining) }));
      if (remaining !== null && percent(remaining).length >= 4) value.dataset.longValue = 'true';
      value.className = 'whale-quota-summary-value';
      if (remaining !== null) value.classList.add('whale-quota-summary-known');
      attachModuleStyle(value, period, field.percentSize, field.percentStyle);
      const timing = text(row, 'div', ''); timing.className = 'whale-quota-summary-timing';
      if (addQuotaReset(timing, item, true)) {
        const display = resetDisplays.get(period);
        if (display) timing.querySelector('button').dataset.quotaDisplay = display;
      } else if (remaining === null) {
        text(timing, 'small', () => T(fallback)).className = 'whale-quota-summary-status';
      }
      if (item?.stale) {
        const stale = text(timing, 'span', () => T('quotaStaleShort'));
        stale.className = 'whale-quota-summary-stale';
        B(stale, 'title', () => T('staleQuota'));
      }
      const meter = text(row, 'div', ''); meter.className = 'whale-quota-summary-meter';
      meter.setAttribute('aria-hidden', 'true');
      if (remaining !== null) meter.style.setProperty('--whale-mini-remaining', remaining + '%');
    }
  }
  function close() {
    generation++; card?.remove(); card = content = null; restoreQuotaAfterPrompt = false;
    const onDismiss = dismissSequence; advanceSequence = dismissSequence = null;
    onDismiss?.();
  }
  function closeSequenceQuota() {
    if (!advanceSequence) return;
    dismissSequence = null;
    close();
  }
  async function fetchQuotaWindows() {
    const data = await window.WhaleApi.insights();
    return data.subscription?.windows ?? [];
  }
  function mountQuotaModule(container) {
    renderQuotaBubble(container, [], 'quotaBubbleLoading');
    fetchQuotaWindows().then(windows => {
      if (container.isConnected) renderQuotaBubble(container, windows);
    }).catch(() => { if (container.isConnected) renderQuotaBubble(container); });
  }
  function showQuota() {
    card.dataset.view = 'quota';
    content.querySelector('.whale-quota-phrase')?.remove();
    if (!content.querySelector('.whale-quota-summary')) renderQuotaBubble(content, [], 'quotaBubbleLoading');
    refresh();
  }
  function defaultPhraseLines() {
    return ['quotaPhraseBreathe','quotaPhraseStep','quotaPhraseSpark','quotaPhraseTea','quotaPhraseStars','quotaPhraseFocus']
      .map((key,index) => ({ t:T(key), i18nKey:'panels.'+key, w:1, rgb:index % 2 === 0 ? (index === 2 ? 'aurora' : 'lavender') : '' }));
  }
  function showPhrase() {
    generation++;
    const defaults = defaultPhraseLines().map(line => ({ key:line.i18nKey.slice(7), style:line }));
    const configured = phraseSource();
    const choices = configured.length ? configured : defaults;
    const alternatives = choices.filter(item => (item.key ?? item.text) !== previousPhrase);
    const pool = alternatives.length ? alternatives : choices;
    const weights = pool.map(item => Math.max(1, Math.min(10000, Number(item.weight) || 1)));
    let pick = Math.random() * weights.reduce((total, weight) => total + weight, 0);
    const phrase = pool.find((item, index) => (pick -= weights[index]) < 0) ?? pool[0];
    previousPhrase = phrase.key ?? phrase.text;
    card.dataset.view = 'phrase';
    const view = text(content, 'div', ''); view.className = 'whale-quota-phrase';
    const paint = text(view, 'span', ''); paint.className = 'whale-module-paint';
    const originalText = () => (phrase.key ? T(phrase.key) : phrase.text).trim().replace(/[。．.]+$/u, '');
    const line = text(paint, 'button', originalText);
    line.type = 'button'; line.className = 'whale-quota-phrase-text';
    line.onclick = showQuota;
    const { text: ignored, ...base } = phrase.style || {};
    attachModuleStyle(line, 'phrase:' + (phrase.key ?? phrase.text), 22, 'quotaStylePhrase', base, originalText);
  }
  function addBubbleAction(parent, label, action) {
    const button = text(parent, 'button', () => T(label));
    button.type = 'button'; button.className = 'whale-quota-bubble-action';
    button.onclick = action;
  }
  function updateHostPrompt(next) {
    next = next === 'approval' || next === 'question' ? next : '';
    if (next === prompt) return;
    prompt = next;
    if (!next) {
      if (card?.dataset.view === 'prompt') {
        if (restoreQuotaAfterPrompt) showQuota();
        else close();
      }
      return;
    }
    if (card?.dataset.view !== 'prompt') restoreQuotaAfterPrompt = !!card && mode === 'subscription';
    if (!card && !openCard(document.querySelector('.dshwv-root'))) return;
    generation++;
    card.dataset.view = 'prompt';
    content.replaceChildren();
    const view = text(content, 'div', ''); view.className = 'whale-quota-phrase'; view.setAttribute('role', 'status');
    text(view, 'strong', () => T(next === 'approval' ? 'quotaPromptApproval' : 'quotaPromptQuestion'));
    text(view, 'p', () => T('quotaPromptOpenCodex'));
    addBubbleAction(view, 'close', () => restoreQuotaAfterPrompt ? showQuota() : close());
  }
  function position() {
    if (!card) return;
    const anchor = (root || document).querySelector('.dshwv-img') || document.querySelector('.dshwv-img');
    if (!anchor) return;
    const bounds = anchor.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = card;
    const center = bounds.left + bounds.width / 2;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, center - width / 2));
    const above = bounds.top - height - 2;
    const below = bounds.bottom + 2;
    const atTop = above >= 8 || (below + height > window.innerHeight - 8 && bounds.top >= window.innerHeight - bounds.bottom);
    const top = Math.max(8, Math.min(window.innerHeight - height - 8, atTop ? above : below));
    if (card.style.left !== left + 'px') card.style.left = left + 'px';
    if (card.style.top !== top + 'px') card.style.top = top + 'px';
    if (card.dataset.side !== (atTop ? 'above' : 'below')) card.dataset.side = atTop ? 'above' : 'below';
  }
  function updateButtons() { for (const button of modeButtons) { button.disabled = switching; button.setAttribute('aria-pressed', String(button.dataset.mode === mode)); } for(const el of document.querySelectorAll('[data-account-api]'))el.hidden=mode==='subscription';
    document.documentElement.dataset.accountMode = mode;
    for (const el of document.querySelectorAll('.whale-mode-description')) B(el, 'textContent', () => mode === 'subscription' ? T('modeDescriptionSubscription') : T('modeDescriptionApi'));
    for (const el of document.querySelectorAll('.whale-mode-open')) B(el, 'textContent', () => mode === 'subscription' ? T('modeOpenSubscription') : T('modeOpenApi'));
  }
  function followCard(ownCard) {
    if (card !== ownCard) return;
    position(); window.requestAnimationFrame(() => followCard(ownCard));
  }
  function commit(next) {
    mode = next; try { localStorage.setItem(key, mode); } catch {}
    close(); updateButtons();
    window.dispatchEvent(new CustomEvent('whale-account-view', { detail: { mode } }));
  }
  async function setMode(next) {
    if (!validMode(next) || switching) return false;
    modeRevision++; switching = true; updateButtons(); if (status) B(status, 'textContent', () => T('saving'));
    try {
      const response = await fetch('/api/display-mode', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: next }) });
      if (!response.ok) throw Error(T('switchFailed'));
      const result = await response.json();
      if (result.ok === false || (result.mode || result.displayMode) !== next) throw Error(T('modeNotSaved'));
      commit(next); if (status) B(status, 'textContent', () => next === 'subscription' ? T('modeSavedSubscription') : T('modeSavedApi')); return true;
    } catch (e) { if (status) B(status, 'textContent', () => M(e.message) || T('switchFailed')); return false; }
    finally { switching = false; updateButtons(); }
  }
  async function refresh() {
    if (card?.dataset.view !== 'quota') return;
    const own = ++generation;
    try {
      const windows = await fetchQuotaWindows();
      if (own !== generation || !card) return;
      renderQuotaBubble(content, windows);
    } catch {
      if (own === generation && card) renderQuotaBubble(content);
    }
    position();
  }
  function addClassicFrame(parent, source) {
    const shell = text(parent, 'div', ''); shell.className = 'dshwv-pop whale-quota-cloud';
    shell.setAttribute('aria-hidden', 'true');
    const svg = source.cloneNode(true);
    svg.setAttribute('viewBox', '66 0 776 680');
    const svgNS = 'http://www.w3.org/2000/svg';
    const defs = document.createElementNS(svgNS, 'defs');
    const outline = document.createElementNS(svgNS, 'linearGradient');
    outline.id = 'whale-quota-outline';
    for (const offset of ['0%', '50%', '100%']) {
      const stop = document.createElementNS(svgNS, 'stop');
      stop.setAttribute('offset', offset);
      outline.append(stop);
    }
    defs.append(outline); svg.prepend(defs);
    for (const shape of svg.querySelectorAll('.dshwv-bshape,.dshwv-b1,.dshwv-b2')) {
      shape.setAttribute('fill', 'var(--whale-quota-bubble)');
      shape.setAttribute('stroke', 'url(#whale-quota-outline)');
    }
    const body = svg.querySelector('.dshwv-bshape');
    const outlinePath = 'M 827 247 C 827 388 677 482 469 482 C 448 482 430 481 414 479 C 389 515 325 505 302 463 C 166 428 81 352 81 246 C 81 108 245 21 456 21 C 661 21 827 109 827 247 Z';
    body.setAttribute('d', outlinePath);
    shell.append(svg);
    return shell;
  }
  function openCard(anchorRoot) {
    root = anchorRoot?.querySelector ? anchorRoot : document;
    const classicFrame = root.querySelector('.dshwv-pop > svg');
    if (!classicFrame) return false;
    card = document.createElement('section');
    card.className = 'whale-account-card';
    B(card, 'aria-label', () => T('subscriptionDetails'));
    const cloud = addClassicFrame(card, classicFrame);
    content = text(card, 'div', ''); content.className = 'whale-quota-content';
    card.tabIndex = 0;
    card.addEventListener('keydown', event => {
      if (event.target !== card || card.dataset.view === 'prompt' || !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      if (card.dataset.view === 'phrase') showQuota();
      else if (advanceSequence) advanceSequence();
      else showPhrase();
    });
    card.addEventListener('click', event => {
      if (event.target.closest('button') || card.dataset.view !== 'quota') return;
      if (advanceSequence) advanceSequence();
      else showPhrase();
    });
    document.body.append(card);
    followCard(card);
    window.requestAnimationFrame(() => {
      if (!cloud.isConnected) return;
      cloud.classList.add('dshwv-pop-open');
      cloud.parentElement.classList.add('whale-quota-open');
    });
    return true;
  }
  function openSequenceQuota(anchorRoot, onAdvance, onDismiss) {
    closeSequenceQuota();
    if (card) close();
    if (!openCard(anchorRoot)) return false;
    advanceSequence = onAdvance; dismissSequence = onDismiss;
    showQuota();
    return true;
  }
  function toggleBubble(anchorRoot) {
    if (mode !== 'subscription') return false;
    if (card) { close(); return true; }
    if (!openCard(anchorRoot)) return false;
    showQuota();
    return true;
  }
  function notice(value) {
    if (mode !== 'subscription') return;
    const message = noticeText(value);
    if (message) window.whaleToast?.(message);
    if (card) refresh();
  }
  function init() {
    const style = document.createElement('style'); style.textContent = `.whale-account-menu button{cursor:pointer;border:1px solid var(--gpt-focus);border-radius:8px;padding:5px 9px;background:var(--gpt-surface);color:var(--gpt-ink)}.whale-account-menu{font:12px/1.5 system-ui;padding:5px}.whale-account-menu summary{cursor:pointer}.whale-account-menu button[aria-pressed=true]{background:var(--gpt-accent);color:var(--gpt-on-accent)}.whale-account-menu small{display:block;max-width:230px;margin-top:5px}`; document.head.append(style);
    const menu = document.querySelector('.dshwv-menu');
    if (menu) {
      const details = text(menu, 'section', ''); details.className = 'whale-account-menu'; text(details, 'strong', () => (T('panelTitle'))); menu.prepend(details);
      const row = text(details, 'div', ''); row.setAttribute('role', 'group'); B(row, 'aria-label', () => T('modeGroup'));
      for (const [value, label] of [['api', 'apiBalance'], ['subscription', 'subscription']]) { const button = text(row, 'button', () => T(label)); button.dataset.mode = value; button.onclick = () => setMode(value); modeButtons.push(button); }
      text(details, 'p', '').className = 'whale-mode-description';
      const open = text(details, 'button', ''); open.className = 'whale-mode-open'; open.onclick = () => window.dispatchEvent(new Event(mode === 'subscription' ? 'whale-open-insights' : 'whale-open-settings'));
      status = text(details, 'small', () => (T('modeHelp'))); status.setAttribute('role', 'status'); updateButtons();
      const view = menu.querySelector('.dshwv-menuview');
      if (view) {
        const themeMenu = text(view, 'details', '');
        themeMenu.className = 'whale-theme-menu';
        themeMenu.dataset.settingsGroup = 'appearance';
        view.prepend(themeMenu);
        const themeLabel = text(themeMenu, 'summary', () => T('theme'));
        themeLabel.id = 'whale-theme-label';
        const themeOptions = text(themeMenu, 'div', '');
        themeOptions.setAttribute('role', 'group');
        themeOptions.setAttribute('aria-labelledby', themeLabel.id);
        const themeButtons = [];
        const updateThemeButtons = () => {
          for (const button of themeButtons) {
            button.setAttribute('aria-pressed', String(button.dataset.themeChoice === window.WhaleTheme.current));
          }
        };
        for (const [value, label] of [['light', 'themeLight'], ['dark', 'themeDark']]) {
          const button = text(themeOptions, 'button', () => T(label));
          button.type = 'button';
          button.dataset.themeChoice = value;
          button.onclick = () => {
            if (window.WhaleTheme.set(value)) updateThemeButtons();
            else window.whaleToast?.(T('storageFailed'));
          };
          themeButtons.push(button);
        }
        updateThemeButtons();
        const resetRow = text(view, 'div', '');
        resetRow.className = 'dshwv-menu-row whale-quota-reset-setting';
        resetRow.dataset.settingsGroup = 'appearance';
        const resetLabel = text(resetRow, 'label', () => T('quotaResetDisplay'));
        resetLabel.htmlFor = 'whale-quota-reset-format';
        const resetSelect = text(resetRow, 'select', ''); resetSelect.id = resetLabel.htmlFor;
        for (const [value, label] of resetFormats) text(resetSelect, 'option', () => T(label)).value = value;
        resetSelect.value = preferences.dataset.quotaResetFormat;
        resetSelect.onchange = () => {
          try { localStorage.setItem(resetKey, resetSelect.value); }
          catch {
            resetSelect.value = preferences.dataset.quotaResetFormat;
            window.whaleToast?.(T('storageFailed'));
            return;
          }
          setResetFormat(resetSelect.value);
          updateCountdowns();
        };
        const motionRow = text(view, 'div', '');
        motionRow.className = 'dshwv-menu-row whale-quota-motion-setting';
        motionRow.dataset.settingsGroup = 'appearance';
        const motionLabel = text(motionRow, 'label', () => T('quotaMotion'));
        const motionToggle = text(motionRow, 'input', ''); motionToggle.type = 'checkbox';
        motionToggle.id = motionLabel.htmlFor = 'whale-quota-motion';
        motionToggle.checked = preferences.dataset.quotaMotion === 'on';
        motionToggle.onchange = () => {
          const value = motionToggle.checked ? 'on' : 'off';
          try {
            localStorage.setItem(motionKey, value);
            preferences.dataset.quotaMotion = value;
          } catch {
            motionToggle.checked = preferences.dataset.quotaMotion === 'on';
            window.whaleToast?.(T('storageFailed'));
          }
        };
        const styleMenu = text(view, 'details', ''); styleMenu.className = 'whale-theme-menu whale-quota-style-menu';
        styleMenu.dataset.settingsGroup = 'appearance';
        text(styleMenu, 'summary', () => T('quotaModuleStyles'));
        const actions = text(styleMenu, 'div', ''); actions.setAttribute('role', 'group');
        appendQuotaStyleControls(actions);
        const editPhrases = text(actions, 'button', () => T('quotaStylePhrase')); editPhrases.type = 'button';
        editPhrases.onclick = () => styleEditor?.openPhrases();
        const bubbleMenu = text(view, 'details', ''); bubbleMenu.className = 'whale-theme-menu whale-quota-style-menu';
        bubbleMenu.dataset.settingsGroup = 'appearance';
        text(bubbleMenu, 'summary', () => T('quotaBubbleSystem'));
        const layoutRow = text(bubbleMenu, 'div', ''); layoutRow.className = 'dshwv-menu-row whale-quota-reset-setting';
        const layoutLabel = text(layoutRow, 'label', () => T('quotaBubblePresentation'));
        const layout = text(layoutRow, 'select', ''); layout.id = layoutLabel.htmlFor = 'whale-bubble-presentation';
        for (const [value,label] of [['quota','quotaBubblePresentationQuota'],['classic','quotaBubblePresentationClassic']]) {
          text(layout, 'option', () => T(label)).value = value;
        }
        layout.value = classicQueue ? 'classic' : 'quota';
        layout.onchange = () => {
          try { localStorage.setItem(presentationKey, layout.value); }
          catch { layout.value = classicQueue ? 'classic' : 'quota'; window.whaleToast?.(T('storageFailed')); return; }
          classicQueue = layout.value === 'classic';
          close(); styleEditor?.closeClassic();
        };
        const launchEditor = text(bubbleMenu, 'button', () => T('quotaBubbleEditSequence'));
        launchEditor.type = 'button'; launchEditor.onclick = () => styleEditor?.openPhrases();
        themeMenu.after(resetRow, motionRow, styleMenu, bubbleMenu);
        const languageRow = text(view, 'div', ''); languageRow.className = 'dshwv-menu-row whale-language-row'; languageRow.dataset.settingsGroup = 'appearance';
        const languageLabel = text(languageRow, 'label', () => T('language')); languageLabel.htmlFor = 'whale-language';
        const language = document.createElement('select'); language.id = 'whale-language';
        language.add(new Option('中文', 'zh-CN')); language.add(new Option('English', 'en')); language.value = window.WhaleI18n.locale;
        B(language, 'aria-label', () => T('language')); language.onchange = () => { if (!window.WhaleI18n.setLocale(language.value)) { language.value = window.WhaleI18n.locale; window.whaleToast?.(T('storageFailed')); } };
        languageRow.append(language); text(languageRow, 'small', () => T('languageHelp'));
        window.WhaleI18n.onChange(() => { language.value = window.WhaleI18n.locale; position(); });
        const rows = [...view.children];
        const groups = ['appearanceGroup', 'feedbackGroup', 'resourcesGroup'].map(label => {
          const group = document.createElement('details'); group.className = 'whale-menu-group'; group.dataset.settingsGroup = {appearanceGroup:'appearance',feedbackGroup:'feedback',resourcesGroup:'resources'}[label];
          text(group, 'summary', () => T(label)); view.append(group); return group;
        });
        groups[0].open = true;
        for (const child of rows) {
          if (child.classList.contains('dshwv-menu-sep')) { child.remove(); continue; }
          const index = child.dataset.settingsGroup === 'feedback' ? 1 : child.dataset.settingsGroup === 'resources' ? 2 : 0;
          groups[index].append(child);
        }
      }
    }
    const initialRevision = modeRevision;
    fetch('/api/display-mode', { cache: 'no-store' }).then(async response => { if (!response.ok) return; const data = await response.json(); const next = data.mode || data.displayMode; if (validMode(next) && !switching && modeRevision === initialRevision) commit(next); }).catch(() => {});
    window.addEventListener('resize', position);
    window.addEventListener('whale-host-prompt', event => updateHostPrompt(event.detail));
    setInterval(updateCountdowns, 15000);
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape' && card && !document.querySelector('dialog[open]')) close();
    });
    window.addEventListener('whale-mode-changing', close);
  }
  window.WhaleAccountView = { get mode() { return mode; }, get classicQueue() { return classicQueue; }, toggleBubble, openSequenceQuota, closeSequenceQuota, mountQuotaModule, renderStylePreview, appendQuotaStyleControls, defaultPhraseLines, refresh, notice, close, setMode, quotaLabel, renderQuotaWindows, setPhraseSource(source) { phraseSource = source; }, setStyleEditor(editor) { styleEditor = editor; } };
  // Deferred scripts run at readyState=interactive before the widget creates its menu.
  if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', init, { once: true }); else init();
})();
