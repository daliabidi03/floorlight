// Espace et thème posés avant le premier affichage, sans éclair (EXT-88, ADR-064) : la partie
// publique en clair, l'application connectée en sombre. Aucun choix de thème. Une adresse ouverte à
// tous (les marchés et leurs fiches) est dans l'application pour une session ouverte dans ce
// navigateur. Le cadre de la page confirme ensuite l'espace (shared/lib/space.ts). Fichier
// externe : la politique de sécurité du site interdit les scripts en ligne.
(function applySpaceBeforeFirstPaint() {
  var APP_PREFIXES = [
    "/dashboard",
    "/trade",
    "/portfolios",
    "/transactions",
    "/notifications",
    "/dali",
    "/profile",
    "/strategies",
    "/ai-agent",
    "/my-analyses",
    "/structuring",
    "/academy",
    "/game-room",
    "/arena",
    "/stress-testing",
    "/actuarial",
    "/admin",
  ];
  var SHARED_PREFIX = "/markets";
  var path = window.location.pathname;
  function startsWith(prefix) {
    return path === prefix || path.indexOf(prefix + "/") === 0;
  }
  var hasSession = false;
  try {
    hasSession = localStorage.getItem("floorlight.session") !== null;
  } catch (unavailable) {
    hasSession = false;
  }
  var isApp = APP_PREFIXES.some(startsWith) || (hasSession && startsWith(SHARED_PREFIX));
  var root = document.documentElement;
  root.setAttribute("data-space", isApp ? "app" : "public");
  root.setAttribute("data-theme", isApp ? "dark" : "light");
})();
