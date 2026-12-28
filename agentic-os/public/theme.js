// Classic script in <head>: applies the saved appearance before first paint.
(() => {
  const root = document.documentElement;
  const read = () => {
    try { return localStorage.getItem('autos-theme'); } catch { return null; }
  };
  const apply = value => {
    if (value === 'light' || value === 'dark') root.dataset.theme = value;
    else delete root.dataset.theme;
  };
  apply(read());
  addEventListener('storage', event => { if (event.key === 'autos-theme') apply(event.newValue); });
  window.autosTheme = {
    get: () => root.dataset.theme || 'auto',
    set(value) {
      apply(value);
      try {
        if (root.dataset.theme) localStorage.setItem('autos-theme', value);
        else localStorage.removeItem('autos-theme');
      } catch { /* private mode: the choice lasts for this page */ }
    }
  };
  addEventListener('DOMContentLoaded', () => {
    const link = document.createElement('link');
    link.rel = 'icon';
    link.href = getComputedStyle(root).getPropertyValue('--logo').trim().replace(/^url\(["']?|["']?\)$/g, '');
    document.head.append(link);
  });
})();
