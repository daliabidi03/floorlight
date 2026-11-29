import { useId } from "react";

import type { Trend } from "@/shared/lib/trend";

const TONE_COLORS: Record<Trend, string> = {
  up: "var(--gain)",
  down: "var(--loss)",
  flat: "var(--chart-5)",
};

interface SparklineProps {
  values: number[];
  trend: Trend;
  width?: number;
  height?: number;
  /** Ligne pointillée de référence (la clôture de départ). */
  reference?: number;
  /** Remplissage doux sous la courbe ; le Command Center trace une ligne seule (EXT-243, A.1 : pas de dégradé). */
  isFilled?: boolean;
}

/**
 * Courbe miniature (refonte 2) : la forme d'une période, sans axe ni chiffre ; décorative, la
 * valeur et sa variation sont écrites à côté. Couleur du sens de la variation, remplissage doux.
 */
export function Sparkline({
  values,
  trend,
  width = 96,
  height = 32,
  reference,
  isFilled = true,
}: SparklineProps) {
  const gradientId = useId();
  if (values.length < 2) {
    return <svg width={width} height={height} aria-hidden="true" />;
  }
  const all = reference === undefined ? values : [...values, reference];
  const low = Math.min(...all);
  const high = Math.max(...all);
  const span = high - low || 1;
  const xOf = (index: number) => (index / (values.length - 1)) * width;
  const yOf = (value: number) => height - 2 - ((value - low) / span) * (height - 4);
  const line = values
    .map(
      (value, index) =>
        `${index === 0 ? "M" : "L"}${xOf(index).toFixed(1)},${yOf(value).toFixed(1)}`,
    )
    .join(" ");
  const color = TONE_COLORS[trend];
  return (
    <svg
      width={width}
      height={height}
      aria-hidden="true"
      className="block shrink-0 overflow-visible"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.28} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      {reference !== undefined && (
        <line
          x1={0}
          x2={width}
          y1={yOf(reference)}
          y2={yOf(reference)}
          stroke="var(--text-muted)"
          strokeWidth={1}
          strokeDasharray="2 3"
          opacity={0.6}
        />
      )}
      {isFilled && (
        <path d={`${line} L${width},${height} L0,${height} Z`} fill={`url(#${gradientId})`} />
      )}
      <path d={line} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}
