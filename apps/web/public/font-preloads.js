// Polices du premier écran, préchargées avant le premier rendu (ADR-054, ADR-063 D3) : l'accueil
// est tout en Bodoni Moda, avec Caveat Brush pour sa première phrase ; connexion et inscription
// n'affichent aucun chiffre en Mono ; les autres pages ouvrent sur Newsreader, Atkinson Hyperlegible
// Next et Mono. Une police préchargée sans servir ferait perdre de la bande passante au premier
// écran, et la console du navigateur le signalerait.
(function preloadFirstScreenFonts() {
  var HOME_FONTS = ["bodoni-moda-latin-normal.woff2", "caveat-brush-french.woff2"];
  var SITE_FONTS = [
    "newsreader-latin-wght-normal.woff2",
    "atkinson-hyperlegible-next-latin-wght-normal.woff2",
    "atkinson-hyperlegible-mono-latin-wght-normal.woff2",
  ];
  var ENTRY_FONTS = SITE_FONTS.slice(0, 2);
  var ENTRY_PAGES = ["/login", "/register"];
  var path = window.location.pathname;
  var files = SITE_FONTS;
  if (path === "/") {
    files = HOME_FONTS;
  } else if (ENTRY_PAGES.indexOf(path) !== -1) {
    files = ENTRY_FONTS;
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
