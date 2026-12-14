(() => {
  'use strict';
  function bubbleModuleFontU(level) {
    var n = Number(level) || 6;
    n = Math.max(1, Math.min(50, Math.round(n)));
    return Math.round(40 + (n - 1) * 200 / 49);
  }
  function bubbleMarqueeDur() {
    return Math.round(1500 + Math.random() * 3000) + 'ms';
  }
  const schemes = new Set(['macaron','candy','rouge','bamboo','aurora','deepsea','sunset',
    'forest','champagne','lavender','mint','lava','galaxy','ink','indigo']);
  let saved = {master:{}, modules:{}};
  function resolve(uid, base = {}, styles = saved) {
    const entry = styles.modules[uid];
    return { ...base, ...(entry?.inherit === false ? entry.style : styles.master) };
  }
  function blockOf(m, rowContent, styles = saved) {
    if (m.uid) m = resolve(m.uid, m, styles);
    if (rowContent.line?.uid) {
      const line = rowContent.line;
      const override = styles.modules[line.uid];
      m = { ...m, ...line, ...(override?.inherit === false ? override.style : {}) };
      rowContent = { ...rowContent, line:null };
    }
    var line = rowContent ? rowContent.line : null;
    var fSize = m.size;
    var fColor = m.color;
    var fBold = m.bold;
    var fItalic = m.italic;
    var fUl = m.ul;
    var fRgb = m.rgb;
    if (line) {
      if (line.size) fSize = line.size;
      if (line.color) fColor = line.color;
      if (line.bold === false) fBold = false; else if (line.bold === true) fBold = true;
      if (line.italic === false) fItalic = false; else if (line.italic === true) fItalic = true;
      if (line.ul === false) fUl = false; else if (line.ul === true) fUl = true;
      if (line.rgb) fRgb = line.rgb;
    }
    if (m.type === 'random' && fBold !== false) fBold = true;
    var effBg = '';
    var effBgRgb = '';
    {
      if (line && line.bgRgb) effBgRgb = String(line.bgRgb); else if (line && line.bg) effBg = String(line.bg);
      if (!effBgRgb && !effBg) {
        if (m.bgRgb) effBgRgb = String(m.bgRgb); else if (m.bg) effBg = String(m.bg);
      }
    }
    if (effBgRgb === 'true') effBgRgb = 'macaron';
    var needBg = !!(effBgRgb || effBg);
    var row = document.createElement('div');
    row.className = 'dshwv-trow';
    if (m.uid) row.dataset.moduleUid = m.uid;
    row.dataset.bubbleModule = m.type || 'text';
    var tx = row;
    if (needBg) {
      row.style.padding = '1px 6px';
      row.style.borderRadius = '7px';
      row.style.textShadow = 'none';
      tx = document.createElement('span');
      tx.className = 'dshwv-trowtx';
      row.appendChild(tx);
    }
    tx.textContent = String(rowContent.txt);
    if (rowContent.moneyText) WhaleMoney.bind(tx, rowContent.moneyText);
    row.style.fontSize = 'calc(var(--dshw-u) * ' + bubbleModuleFontU(fSize) + ')';
    if (fBold) row.style.fontWeight = m.type === 'balance' ? '900' : '700'; else if (m.type === 'balance') row.style.fontWeight = '800';
    if (fItalic) row.style.fontStyle = 'italic';
    if (fUl) row.style.textDecoration = 'underline';
    var fFont = m.fontFamily || '';
    if (line && line.fontFamily) fFont = line.fontFamily;
    if (fFont) row.style.fontFamily = fFont;
    var marquee = fRgb;
    function applyTextGradient(target, g) {
      target.classList.add('dshwv-trowtx', 'dshwv-rgb');
      var scheme = g === true ? 'macaron' : String(g || 'macaron');
      if (schemes.has(scheme)) target.classList.add('dshwv-rgb-' + scheme);
    }
    if (marquee) {
      var mt = needBg ? tx : row;
      applyTextGradient(mt, marquee);
      mt.style.animationDuration = bubbleMarqueeDur();
    } else if (fColor) {
      row.style.color = fColor;
    }
    if (needBg) {
      if (effBgRgb) {
        row.classList.add('dshwv-bgrgb');
        if (schemes.has(effBgRgb)) row.classList.add('dshwv-bgrgb-' + effBgRgb);
        row.style.animationDuration = bubbleMarqueeDur();
      } else if (effBg) {
        row.style.background = effBg;
      }
    }
    return {
      el: row,
      tx: tx,
      fSize: fSize,
      mod: m,
      bg: needBg
    };
  }
  window.WhaleModuleStyle = Object.freeze({ resolve, setStyles(value) { saved = value; }, blockOf, bubbleModuleFontU });
})();
