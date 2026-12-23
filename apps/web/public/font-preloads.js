// Polices du premier écran, préchargées avant le premier rendu (ADR-054, ADR-063 D3, ADR-064) :
// - la partie publique a ses titres en Bodoni Moda et son texte en Atkinson Hyperlegible, l'italique de Bodoni en
//   plus sur À propos ;
//   l'accueil y ajoute Caveat Brush pour sa
//   première phrase, les marchés, le design system, Découvrir et la leçon d'exemple la police mono
//   de leurs chiffres
//   (sur Découvrir, les nombres des filtres d'activités sont au premier écran : sans elle, leur
//   largeur réservée en « ch » changeait à l'arrivée de la police, 14/11/2026) ;
// - l'application écrit en Atkinson Hyperlegible, titres compris, et ses chiffres dans sa version
//   à chasse fixe.
// Mêmes adresses que public/space-init.js. Une police préchargée sans servir ferait perdre de la
// bande passante au premier écran, et la console du navigateur le signalerait.
(function preloadFirstScreenFonts() {
  var BODONI = "bodoni-moda-latin-normal.woff2";
  var BODONI_ITALIC = "bodoni-moda-latin-italic.woff2";
  var CAVEAT = "caveat-brush-french.woff2";
  var MONO = "atkinson-hyperlegible-mono-latin-wght-normal.woff2";
  var TEXT = "atkinson-hyperlegible-next-latin-wght-normal.woff2";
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
  var PUBLIC_FIGURE_PATHS = ["/discover", "/learn/lecon-exemple"];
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
  var files = [BODONI, TEXT];
  if (APP_PREFIXES.some(startsWith) || (hasSession && startsWith("/markets"))) {
    files = [TEXT, MONO];
  } else if (path === "/") {
    files = [BODONI, TEXT, CAVEAT];
  } else if (PUBLIC_FIGURE_PREFIXES.some(startsWith) || PUBLIC_FIGURE_PATHS.indexOf(path) >= 0) {
    files = [BODONI, TEXT, MONO];
  }
  // À propos montre de l'italique dès le premier écran (« Trading floor », « light ») : sans
  // préchargement, le texte se recomposerait à son arrivée
  if (path === "/about") {
    files.push(BODONI_ITALIC);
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
