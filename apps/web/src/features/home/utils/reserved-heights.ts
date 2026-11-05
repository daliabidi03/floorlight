/**
 * La hauteur de chaque section une fois ses données arrivées, mesurée sur la plateforme réelle à
 * chaque seuil de largeur (05/11/2026). Réservée dès le squelette : sur un réseau lent, rien ne saute
 * quand les réponses arrivent (NFR-02). `e2e/home.spec.ts` vérifie qu'elle tient.
 */
export const RESERVED_HEIGHTS = {
  summary: "min-h-[1230px] md:min-h-[1260px] lg:min-h-[980px] xl:min-h-[940px]",
  movers: "min-h-[1325px] md:min-h-[905px] lg:min-h-[890px] xl:min-h-[880px]",
  planet: "min-h-[880px] md:min-h-[1060px] lg:min-h-[790px]",
  strategies: "min-h-[745px] md:min-h-[950px] lg:min-h-[985px] xl:min-h-[830px] 2xl:min-h-[810px]",
  economy: "min-h-[1310px] md:min-h-[1330px] lg:min-h-[940px] xl:min-h-[1040px] 2xl:min-h-[980px]",
  news: "min-h-[960px] md:min-h-[875px] lg:min-h-[800px] xl:min-h-[815px] 2xl:min-h-[795px]",
} as const;
