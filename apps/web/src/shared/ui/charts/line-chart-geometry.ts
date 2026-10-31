/** Géométrie d'un graphique en courbes : tracés, étiquettes directes, jour sous le pointeur. */

/**
 * Tracé SVG d'une série : les valeurs absentes (null) coupent la courbe au lieu d'inventer un
 * segment entre deux points éloignés.
 */
export function linePath(
  values: (number | null)[],
  xOf: (index: number) => number,
  yOf: (value: number) => number,
): string {
  const commands: string[] = [];
  let isDrawing = false;
  values.forEach((value, index) => {
    if (value === null) {
      isDrawing = false;
      return;
    }
    commands.push(`${isDrawing ? "L" : "M"} ${xOf(index).toFixed(1)} ${yOf(value).toFixed(1)}`);
    isDrawing = true;
  });
  return commands.join(" ");
}

/** L'indice du jour le plus proche d'une abscisse, borné aux jours du graphique. */
export function indexAt(x: number, left: number, width: number, count: number): number {
  if (count <= 1 || width <= 0) {
    return 0;
  }
  const ratio = (x - left) / width;
  return Math.min(count - 1, Math.max(0, Math.round(ratio * (count - 1))));
}

/** La dernière valeur connue d'une série, avec son indice. */
export function lastValue(values: (number | null)[]): { index: number; value: number } | null {
  for (let index = values.length - 1; index >= 0; index -= 1) {
    const value = values[index];
    if (value !== null && value !== undefined) {
      return { index, value };
    }
  }
  return null;
}

/**
 * Ordonnées des étiquettes posées au bout des courbes : chacune au plus près de sa courbe, sans
 * chevaucher sa voisine (`gap` pixels au moins entre deux), dans les bornes du graphique.
 */
export function spreadLabels(wanted: number[], gap: number, top: number, bottom: number): number[] {
  const order = wanted
    .map((y, index) => ({ y, index }))
    .sort((first, second) => first.y - second.y);
  const placed: number[] = [];
  for (const [rank, label] of order.entries()) {
    const previous = placed[rank - 1];
    placed.push(Math.max(label.y, previous === undefined ? top : previous + gap));
  }
  // Repousse vers le haut ce qui dépasse en bas
  for (let rank = placed.length - 1; rank >= 0; rank -= 1) {
    const next = placed[rank + 1];
    const limit = next === undefined ? bottom : next - gap;
    placed[rank] = Math.min(placed[rank] ?? limit, limit);
  }
  const result = new Array<number>(wanted.length);
  order.forEach((label, rank) => {
    result[label.index] = placed[rank] ?? label.y;
  });
  return result;
}

/** Abscisse du jour `index` sur `count` jours, de `left` à `left + width`. */
export function scaleX(index: number, count: number, left: number, width: number): number {
  return left + (count <= 1 ? 0 : (index / (count - 1)) * width);
}

/** Ordonnée d'une valeur entre `low` (en bas, à `baseline`) et `high` (en haut). */
export function scaleY(
  value: number,
  low: number,
  high: number,
  baseline: number,
  height: number,
): number {
  return baseline - ((value - low) / (high - low || 1)) * height;
}

/**
 * Surface sous une courbe, jusqu'à la ligne de base, du premier au dernier point connu (courbe
 * remplie du résumé des marchés). Vide sans au moins deux points.
 */
export function areaPath(
  values: (number | null)[],
  xOf: (index: number) => number,
  yOf: (value: number) => number,
  baseline: number,
): string {
  const known = values.flatMap((value, index) => (value === null ? [] : [{ value, index }]));
  const first = known[0];
  const last = known.at(-1);
  if (first === undefined || last === undefined || known.length < 2) {
    return "";
  }
  const line = known
    .map(({ value, index }, rank) => `${rank === 0 ? "M" : "L"}${xOf(index)},${yOf(value)}`)
    .join(" ");
  return `${line} L${xOf(last.index)},${baseline} L${xOf(first.index)},${baseline} Z`;
}
