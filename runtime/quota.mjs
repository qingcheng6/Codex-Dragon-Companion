import { isDeepStrictEqual } from 'node:util';

const periods = new Map([[300, '5h'], [10080, 'week']]);
const maxAge = 15 * 60_000;

export function quotaSnapshot(payload, at, now) {
  if (!Number.isFinite(at) || at > now + 60_000) return [];
  return quotaWindows(alias(payload, ['rate_limits', 'rateLimits']), at, now);
}

function withFreshness(window, now) {
  const stale = now - window.observedAt > maxAge ||
    !Number.isFinite(window.resetsAt) || window.resetsAt <= now;
  return { ...window, stale, freshness: stale ? 'stale' : 'live' };
}

const ALIAS_CONFLICT = Symbol('conflicting aliases');
function alias(value, names) {
  const present=names.filter(name=>Object.hasOwn(value,name) && value[name] !== undefined);
  if (!present.length) return undefined;
  const selected=value[present[0]];
  return present.every(name=>isDeepStrictEqual(value[name],selected)) ? selected : ALIAS_CONFLICT;
}
export function quotaWindows(value, at, now) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !Number.isFinite(at)) return [];
  // Codex emits independent buckets in the same stream. Missing IDs are a
  // compatibility fallback only; an explicit, different ID is never account quota.
  const id=alias(value,['limit_id','limitId']),name=alias(value,['limit_name','limitName']);
  if (id === ALIAS_CONFLICT || name === ALIAS_CONFLICT || name != null && typeof name !== 'string') return [];
  const explicit = id === 'codex';
  if (!explicit && (id != null || name != null && name !== 'Codex' && name !== 'codex')) return [];
  const result = [];
  for (const key of ['primary','secondary']) {
    const w = value[key];
    if (!w || typeof w !== 'object' || Array.isArray(w)) continue;
    const used=alias(w,['used_percent','usedPercent']);
    const mins=alias(w,['window_minutes','window_duration_mins','windowDurationMins','windowMinutes']);
    const resets=alias(w,['resets_at','resetsAt']);
    if (!Number.isFinite(used) || used < 0 || used > 100 || resets === ALIAS_CONFLICT) continue;
    if (!periods.has(mins)) continue;
    // Both protocol spellings carry epoch seconds; the renderer uses milliseconds.
    const resetMs = Number.isFinite(resets) ? resets * 1000 : null;
    const reset = Number.isFinite(resetMs) ? resetMs : null;
    result.push(withFreshness({ key: periods.get(mins), label:mins === 300 ? '5 小时' : '周', windowDurationMins:mins,
      usedPercent:used, remainingPercent:100-used, resetsAt:reset,
      observedAt:at,
      source:explicit ? 'codex' : 'legacy-unscoped' }, now));
  }
  return result;
}

// Merge by duration, never by primary/secondary position or whole event. The
// official account bucket outranks an ambiguous old-client snapshot. Equal-time
// fragments fill missing reset data; conflicting values use a conservative,
// order-independent choice (higher usage and earlier reset).
export function mergeQuotaWindows(previous, incoming, now) {
  const windows = new Map();
  for (const item of [...previous, ...incoming]) {
    const old = windows.get(item.windowDurationMins);
    const rank = w => w.source === 'codex' ? 1 : 0;
    if (!old || rank(item) > rank(old) || rank(item) === rank(old) && item.observedAt > old.observedAt) {
      windows.set(item.windowDurationMins, {...item});
    } else if (rank(item) === rank(old) && item.observedAt === old.observedAt) {
      const usedPercent = Math.max(old.usedPercent, item.usedPercent);
      const resets = [old.resetsAt, item.resetsAt].filter(Number.isFinite);
      windows.set(item.windowDurationMins, {...old, usedPercent, remainingPercent:100-usedPercent,
        resetsAt:resets.length ? Math.min(...resets) : null});
    }
  }
  return [...windows.values()].sort((a,b) => a.windowDurationMins-b.windowDurationMins).map(w => withFreshness(w, now));
}
