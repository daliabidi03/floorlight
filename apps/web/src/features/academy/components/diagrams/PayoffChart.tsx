import { useId } from "react";

import { formatNumber } from "@/shared/i18n/format";

interface PayoffChartProps {
  label: string;
  /** Gain ou perte par action, pour un prix du sous-jacent à l'échéance. */
  payoffAt: (spot: number) => number;
  spotMin: number;
  spotMax: number;
  /** Prix du sous-jacent choisi au curseur, marqué d'un trait vertical. */
  spot: number;
}

const SAMPLES = 120;
const VIEW = 100;
const VERTICAL_PADDING = 0.1;

/**
 * Diagramme de gain et de perte à l'échéance (FOR-04) : la courbe du gain selon le prix du
 * sous-jacent, la zone de gain en vert au-dessus de zéro, de perte en rouge en dessous, et le prix
 * choisi. Les nombres sont écrits à côté, en texte.
 */
export function PayoffChart({ label, payoffAt, spotMin, spotMax, spot }: PayoffChartProps) {
  const clipId = useId();
  const spots = Array.from(
    { length: SAMPLES + 1 },
    (_, index) => spotMin + ((spotMax - spotMin) * index) / SAMPLES,
  );
  const payoffs = spots.map(payoffAt);
  const highest = Math.max(...payoffs, 0);
  const lowest = Math.min(...payoffs, 0);
  const padding = (highest - lowest || 1) * VERTICAL_PADDING;
  const top = highest + padding;
  const span = top - (lowest - padding);
  const x = (value: number) => ((value - spotMin) / (spotMax - spotMin)) * VIEW;
  const y = (value: number) => ((top - value) / span) * VIEW;
  const zero = y(0);
  const curve = spots.map(
    (value, index) => `${String(x(value))},${String(y(payoffs[index] ?? 0))}`,
  );
  const area = `${String(x(spotMin))},${String(zero)} ${curve.join(" ")} ${String(x(spotMax))},${String(zero)}`;
  return (
    <figure className="flex flex-col gap-1">
      <div className="relative h-48">
        <svg
          viewBox={`0 0 ${String(VIEW)} ${String(VIEW)}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full overflow-visible"
        >
          <defs>
            <clipPath id={`${clipId}-gain`}>
              <rect x="0" y="0" width={VIEW} height={zero} />
            </clipPath>
            <clipPath id={`${clipId}-perte`}>
              <rect x="0" y={zero} width={VIEW} height={VIEW - zero} />
            </clipPath>
          </defs>
          <polygon points={area} clipPath={`url(#${clipId}-gain)`} className="fill-gain/25" />
          <polygon points={area} clipPath={`url(#${clipId}-perte)`} className="fill-loss/25" />
          <line
            x1="0"
            x2={VIEW}
            y1={zero}
            y2={zero}
            className="stroke-border"
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            points={curve.join(" ")}
            fill="none"
            className="stroke-text"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1={x(spot)}
            x2={x(spot)}
            y1="0"
            y2={VIEW}
            className="stroke-accent"
            strokeDasharray="4 3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span className="absolute top-0 left-1 font-numeric text-xs text-text-muted">
          {formatNumber(String(highest), 2)}
        </span>
        <span className="absolute bottom-0 left-1 font-numeric text-xs text-text-muted">
          {formatNumber(String(lowest), 2)}
        </span>
        <span
          className="absolute right-1 -translate-y-full font-numeric text-xs text-text-muted"
          style={{ top: `${String(zero)}%` }}
        >
          0
        </span>
      </div>
      <div className="flex justify-between font-numeric text-xs text-text-muted">
        <span>{formatNumber(String(spotMin), 2)}</span>
        <span>{formatNumber(String(spotMax), 2)}</span>
      </div>
      <p className="text-center text-xs text-text-muted">Prix du sous-jacent à l'échéance</p>
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  );
}
