// One revision covers both the sequence and its style overrides.
const fields = { 'five-hours-label':'quota.5h.label', 'five-hours':'quota.5h.value',
  'week-label':'quota.week.label', week:'quota.week.value' };
const valid = id => typeof id === 'string' && /^[a-zA-Z0-9][\w.:-]{0,119}$/.test(id) && !Object.hasOwn(Object.prototype,id);

export function cleanStyle(value = {}) {
  const result = {};
  for (const key of ['bold','italic','ul']) if (typeof value?.[key] === 'boolean') result[key] = value[key];
  if (Number.isFinite(value?.size)) result.size = Math.min(50, Math.max(1, Math.round(value.size)));
  for (const key of ['fontFamily','color','rgb','bg','bgRgb']) {
    const v = value?.[key];
    if (typeof v === 'string' && v.length <= 256 && !/[;{}]|url\s*\(/i.test(v)) result[key] = v;
    if (v === true && /rgb/i.test(key)) result[key] = 'macaron';
  }
  return result;
}

export function bubbleStyles(source, legacy) {
  if (source && source.schemaVersion !== 1) throw Error('Unsupported bubble style version');
  const result = { schemaVersion:1, master:cleanStyle(source?.master), modules:{} };
  for (const [uid,entry] of Object.entries(source?.modules || {})) {
    if (valid(uid)) result.modules[uid] = { inherit:entry?.inherit !== false, style:cleanStyle(entry?.style) };
  }
  if (!source && legacy) {
    let old;
    try { old = JSON.parse(legacy); } catch { return result; }
    for (const [key,id] of Object.entries(fields)) {
      if (old?.[key]) result.modules[id] = {inherit:false,style:cleanStyle(old[key])};
    }
  }
  return result;
}

export function assignIds(items, styles, legacy) {
  const seen = new Set();
  let firstQuota = true, serial = 0;
  let old;
  try { old = JSON.parse(legacy); } catch {}
  function identify(m) {
    if (!valid(m.uid) || seen.has(m.uid) || m.uid.startsWith('quota.')) {
      do { m.uid = 'module-' + (++serial); } while (seen.has(m.uid));
    }
    seen.add(m.uid);
    const phrase = old?.['phrase:' + (m.i18nKey?.slice?.(7) || m.t || m.text)];
    if (phrase && !styles.modules[m.uid]) {
      styles.modules[m.uid] = {inherit:false,style:cleanStyle(phrase)};
      if (phrase.text) { m['t' in m ? 't' : 'text'] = phrase.text; delete m.i18nKey; }
    }
  }
  function visit(item) {
    for (const opt of item?.options || []) visit(opt.item);
    for (const m of item?.modules || []) {
      if (m.type === 'codex-quota' && firstQuota && (!m.uid || m.uid === 'quota')) {
        m.uid = 'quota'; firstQuota = false; seen.add('quota');
      } else identify(m);
      for (const line of m.lines || []) identify(line);
    }
  }
  items.forEach(visit);
  return items;
}
