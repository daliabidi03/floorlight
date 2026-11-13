import type { OverviewPointResponse } from "@/shared/lib/api/generated/market-engine";

const WIDTH = 120;
const HEIGHT = 32;
/** Une ligne d'un pixel : la marge garde son trait entier en haut et en bas. */
const MARGIN = 1;

/**
 * La mini-courbe d'une carte du résumé (EXT-90) : la forme de la séance, sans axe ni chiffre ;
 * décorative, la valeur et la variation sont écrites à côté. Moins de deux points : rien.
 */
export function Sparkline({ points }: { points: OverviewPointResponse[] }) {
  if (points.length < 2) {
    return null;
  }
  const values = points.map((point) => point.value);
  const lowest = Math.min(...values);
  const range = Math.max(...values) - lowest;
  const path = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * WIDTH;
      const y =
        range === 0 ? HEIGHT / 2 : MARGIN + (1 - (value - lowest) / range) * (HEIGHT - 2 * MARGIN);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg
      aria-hidden="true"
      className="d-spark"
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      preserveAspectRatio="none"
    >
      <polyline points={path} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
