/**
 * La hauteur de chaque section une fois ses données arrivées, mesurée sur la plateforme réelle à
 * chaque seuil de largeur (05/11/2026), marges comprises. Lot E (11/11/2026) : un seul écart entre
 * sections, 64 px sur téléphone et 96 px sur grand écran (critique du lot C) ; chaque réserve perd
 * 96 px sous 768 px et 128 px au-delà, puis est remesurée. Réservée dès le squelette : sur un réseau lent, rien ne saute
 * quand les réponses arrivent (NFR-01). `e2e/home.spec.ts` vérifie qu'elle tient.
 */
export const RESERVED_HEIGHTS = {
  summary: "min-h-[1144px] md:min-h-[1172px] lg:min-h-[897px] xl:min-h-[847px]",
  movers: "min-h-[1229px] md:min-h-[777px] lg:min-h-[762px] xl:min-h-[752px]",
  planet: "min-h-[784px] md:min-h-[932px] lg:min-h-[662px]",
  strategies: "min-h-[649px] md:min-h-[822px] lg:min-h-[857px] xl:min-h-[702px] 2xl:min-h-[682px]",
  economy: "min-h-[1254px] md:min-h-[1242px] lg:min-h-[852px] xl:min-h-[952px] 2xl:min-h-[892px]",
  // Le pire cas : des titres qui remplissent toutes leurs lignes, avec leurs symboles. Mesuré le
  // 10/11/2026 avec la typographie du lot C : 1 077 px à 390, 911 à 768, 893 à 1 440, soit, avec
  // les marges du lot E, 981, 783 et 765 px
  news: "min-h-[1004px] md:min-h-[812px] lg:min-h-[792px]",
} as const;
