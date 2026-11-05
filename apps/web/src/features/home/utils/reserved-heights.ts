/**
 * La hauteur de chaque section une fois ses données arrivées, mesurée sur la plateforme réelle à
 * chaque seuil de largeur (05/11/2026). Réservée dès le squelette : sur un réseau lent, rien ne saute
 * quand les réponses arrivent (NFR-02). `e2e/home.spec.ts` vérifie qu'elle tient.
 */
export const RESERVED_HEIGHTS = {
  summary: "min-h-[1240px] md:min-h-[1300px] lg:min-h-[1025px] xl:min-h-[975px]",
  movers: "min-h-[1325px] md:min-h-[905px] lg:min-h-[890px] xl:min-h-[880px]",
  planet: "min-h-[880px] md:min-h-[1060px] lg:min-h-[790px]",
  strategies: "min-h-[745px] md:min-h-[950px] lg:min-h-[985px] xl:min-h-[830px] 2xl:min-h-[810px]",
  economy: "min-h-[1350px] md:min-h-[1370px] lg:min-h-[980px] xl:min-h-[1080px] 2xl:min-h-[1020px]",
  // Le pire cas : des titres qui remplissent toutes leurs lignes, avec leurs symboles
  news: "min-h-[1060px] md:min-h-[900px] lg:min-h-[880px]",
} as const;
