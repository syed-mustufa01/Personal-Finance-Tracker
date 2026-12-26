// Runs before the first paint, so that a dark-mode user never sees a white flash.
(function () {
  var theme = null;
  try {
    theme = localStorage.getItem('mizan:theme');
  } catch {
    /* Storage can be blocked. The system setting is used then. */
  }
  var dark = theme === 'DARK' || (theme !== 'LIGHT' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
})();
