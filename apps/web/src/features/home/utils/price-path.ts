/** Géométrie du graphique de la trajectoire (chapitre « Le prix ») : de l'affichage, aucun calcul financier. */

export interface ChartBox {
  width: number;
  height: number;
  /** Marge intérieure, en haut et en bas : la courbe ne touche jamais le bord. */
  padding: number;
}

export interface PathRange {
  low: number;
  high: number;
}

/** Plus bas et plus haut de toute la trajectoire : l'échelle reste fixe pendant l'arrivée des points. */
export function rangeOf(prices: readonly number[]): PathRange {
  return { low: Math.min(...prices), high: Math.max(...prices) };
}

/** Ordonnée d'un prix dans le cadre : le plus haut en haut, le plus bas en bas. */
export function yOf(price: number, range: PathRange, box: ChartBox): number {
  const span = range.high - range.low;
  const usable = box.height - 2 * box.padding;
  const ratio = span === 0 ? 0.5 : (price - range.low) / span;
  return box.padding + usable * (1 - ratio);
}

/**
 * Chemin SVG des `count` premiers points (tous par défaut), sur une échelle fixée par la
 * trajectoire entière. Chaque chemin a autant de points que la trajectoire : les points pas encore
 * arrivés restent sur le dernier arrivé, pour que deux chemins se transforment l'un en l'autre.
 */
export function linePath(
  prices: readonly number[],
  box: ChartBox,
  count: number = prices.length,
): string {
  if (prices.length === 0) {
    return "";
  }
  const range = rangeOf(prices);
  const step = prices.length > 1 ? box.width / (prices.length - 1) : 0;
  const shown = Math.max(1, Math.min(count, prices.length));
  return prices
    .map((price, index) => {
      const kept = Math.min(index, shown - 1);
      const x = (kept * step).toFixed(2);
      const y = yOf(prices[kept] ?? price, range, box).toFixed(2);
      return `${index === 0 ? "M" : "L"}${x} ${y}`;
    })
    .join(" ");
}
