import { createContext, useContext } from "react";

export type Surface = "solid" | "glass";

/** Une carte en verre (global.css) : fond translucide flouté, bordure lumineuse, ombre légère. */
export const GLASS_CARD = "surface-glass border";

/** La surface des cartes d'une zone de l'écran : en verre dans l'application et le site (ADR-030). */
export const SurfaceContext = createContext<Surface>("solid");

/** Vrai au tableau de bord : la description d'une carte passe dans une bulle à côté du titre. */
export const QuietCardsContext = createContext(false);

/**
 * Vrai au Poste de commande du trader (EXT-211) : toute phrase explicative (« À retenir », note d'une
 * jauge) passe derrière ⓘ ; les chiffres restent visibles.
 */
export const HintedExplanationsContext = createContext(false);

/**
 * Les classes d'une carte selon sa zone : bordure et fond opaques, ou verre (refonte 2, ADR-022
 * D9). Une carte en verre remplit la hauteur de sa ligne : deux cartes côte à côte ont la même.
 */
export function useSurfaceClasses(): string {
  return useContext(SurfaceContext) === "glass"
    ? `${GLASS_CARD} h-full`
    : "border border-border bg-surface-1";
}
