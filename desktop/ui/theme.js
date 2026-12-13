(() => {
  'use strict';
  const key = 'dshw-theme';
  const root = document.documentElement;
  const isTheme = value => value === 'light' || value === 'dark';
  let theme = 'dark';
  try {
    const saved = localStorage.getItem(key);
    if (isTheme(saved)) theme = saved;
  } catch {}
  root.dataset.theme = theme;
  window.WhaleTheme = Object.freeze({
    get current() { return root.dataset.theme; },
    set(value) {
      if (!isTheme(value)) return false;
      try { localStorage.setItem(key, value); }
      catch { return false; }
      root.dataset.theme = value;
      window.WhaleRendering?.presentFor(100);
      return true;
    }
  });
})();
