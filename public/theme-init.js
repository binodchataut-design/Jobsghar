(function () {
  try {
    var saved = localStorage.getItem('jg-theme');
    var isDark =
      saved === 'dark' ||
      (saved !== 'light' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.style.colorScheme = isDark ? 'dark' : 'light';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#0B0F1A' : '#0038A8');
    }
  } catch (e) {
    // Ignore storage/DOM access errors
  }
})();
