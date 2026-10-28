// Thème appliqué avant le premier affichage, sans éclair : le choix enregistré dans ce navigateur
// (preferences-store, version 2), sinon la préférence du système. L'application le reprend
// ensuite. Fichier externe : la politique de sécurité du site interdit les scripts en ligne.
(function applySavedOrSystemTheme() {
  var theme = null;
  try {
    var saved = JSON.parse(localStorage.getItem("floorlight.preferences") || "null");
    if (saved && saved.version === 2 && saved.state) {
      theme = saved.state.theme;
    }
  } catch (unreadable) {
    theme = null;
  }
  if (theme !== "dark" && theme !== "light") {
    theme = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  document.documentElement.setAttribute("data-theme", theme);
})();
