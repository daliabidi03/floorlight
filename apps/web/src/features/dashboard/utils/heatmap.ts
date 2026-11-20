import type { AssetClass } from "@/shared/lib/api/generated/market-engine";

/**
 * Carte de chaleur (EXT-42) : l'intensité de la couleur suit l'ampleur de la variation du jour,
 * par paliers ; le sens est dit aussi par la flèche et le signe (NFR-02, NFR-04).
 */
export const HEAT_STEPS = [0.0025, 0.01, 0.02] as const;

/** L'ordre de lecture des classes : indices d'abord, puis actions, obligations, matières, change. */
export const HEATMAP_CLASS_ORDER: AssetClass[] = ["INDEX", "EQUITY", "BOND", "COMMODITY", "FOREX"];

/** 0 : à peine bougé ; 3 : 2 % ou plus, dans un sens ou dans l'autre. */
export function heatLevel(changeRatio: number): 0 | 1 | 2 | 3 {
  const size = Math.abs(changeRatio);
  if (size >= HEAT_STEPS[2]) {
    return 3;
  }
  if (size >= HEAT_STEPS[1]) {
    return 2;
  }
  if (size >= HEAT_STEPS[0]) {
    return 1;
  }
  return 0;
}

const GAIN_FILLS = ["bg-surface-2", "bg-gain/10", "bg-gain/20", "bg-gain/30"] as const;
const LOSS_FILLS = ["bg-surface-2", "bg-loss/10", "bg-loss/20", "bg-loss/30"] as const;

/** La teinte d'une tuile : vert pour une hausse, rouge pour une baisse, neutre sans mouvement. */
export function heatFill(changeRatio: number): string {
  const level = heatLevel(changeRatio);
  return changeRatio < 0 ? LOSS_FILLS[level] : GAIN_FILLS[level];
}

/**
 * Le pouls du marché (EXT-202) : les `count` plus fortes variations, dans un sens ou dans l'autre,
 * de la plus forte à la plus faible. À égalité, l'ordre reçu est gardé.
 */
export function strongestMoves<T>(tiles: T[], ratioOf: (tile: T) => number, count: number): T[] {
  return [...tiles]
    .sort((first, second) => Math.abs(ratioOf(second)) - Math.abs(ratioOf(first)))
    .slice(0, count);
}
