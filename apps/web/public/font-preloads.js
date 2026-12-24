// Polices du premier écran, préchargées avant le premier rendu (ADR-054, ADR-063 D3, ADR-064) :
// tout le site écrit en Atkinson Hyperlegible ; ses chiffres viennent de Hanken Grotesk, dont le zéro
// n'est pas barré (ADR-115), préchargée là où le premier écran en montre.
// Les titres de la partie publique sont en Bodoni Moda (ADR-116).
// Mêmes adresses que public/space-init.js. Une police préchargée sans servir ferait perdre de la
// bande passante au premier écran, et la console du navigateur le signalerait.
(function preloadFirstScreenFonts() {
  var FIGURES = "hanken-grotesk-figures.woff2";
  var TEXT = "atkinson-hyperlegible-next-latin-wght-normal.woff2";
  var TITLES = "bodoni-moda-latin-normal.woff2";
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
  var PUBLIC_FIGURE_PREFIXES = ["/markets", "/design"];
  var PUBLIC_FIGURE_PATHS = [
    "/",
    "/about",
    "/discover",
    "/learn",
    "/learn/lecon-exemple",
    "/register",
  ];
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
  var files = [TEXT];
  if (APP_PREFIXES.some(startsWith) || (hasSession && startsWith("/markets"))) {
    files = [TEXT, FIGURES];
  } else if (PUBLIC_FIGURE_PREFIXES.some(startsWith) || PUBLIC_FIGURE_PATHS.indexOf(path) >= 0) {
    files = [TEXT, FIGURES, TITLES];
  } else {
    files = [TEXT, TITLES];
  }
  files.forEach(function addPreload(file) {
    var link = document.createElement("link");
    link.rel = "preload";
    link.as = "font";
    link.type = "font/woff2";
    link.crossOrigin = "anonymous";
    link.href = "/fonts/" + file;
    document.head.appendChild(link);
  });
})();
