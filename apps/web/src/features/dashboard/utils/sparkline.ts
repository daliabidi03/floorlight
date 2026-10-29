/** Points d'une mini-courbe (en-tête du tableau de bord) : les valeurs reçues de l'API, mises à l'échelle. */
export interface SparklineShape {
  /** Points SVG « x,y x,y … » ; vide sous deux valeurs. */
  points: string;
  /** Dernier point, marqué d'un rond. */
  last: { x: number; y: number } | null;
}

/** Marge haute et basse : le trait et son rond ne touchent jamais les bords. */
const VERTICAL_MARGIN = 3;

/**
 * Les valeurs, de gauche à droite sur `width`, la plus basse en bas et la plus haute en haut de
 * `height`. Une série plate est tracée au milieu. Ce ne sont que des coordonnées de dessin : aucun
 * chiffre affiché n'en est tiré.
 */
export function sparklineShape(values: number[], width: number, height: number): SparklineShape {
  if (values.length < 2) {
    return { points: "", last: null };
  }
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  const span = highest - lowest;
  const usable = height - 2 * VERTICAL_MARGIN;
  const coordinates = values.map((value, index) => ({
    x: (index / (values.length - 1)) * width,
    y: span === 0 ? height / 2 : VERTICAL_MARGIN + ((highest - value) / span) * usable,
  }));
  const rounded = (coordinate: number) => Number(coordinate.toFixed(2));
  return {
    points: coordinates.map(({ x, y }) => `${String(rounded(x))},${String(rounded(y))}`).join(" "),
    last: coordinates.at(-1) ?? null,
  };
}
