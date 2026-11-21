import type { ShockResponse } from "@/shared/lib/api/generated/risk-lab";

import { shockValue } from "../utils/analyses";

// Un rapport 5:1 qui suit la largeur de la carte : la ligne occupe toute la place
const VIEW_WIDTH = 240;
const VIEW_HEIGHT = 48;
const MARGIN = 6;
const DOT_RADIUS = 3.5;

/**
 * La trajectoire d'un choc : l'écart part de zéro l'année d'avant, puis suit ses années. L'échelle
 * est symétrique autour de zéro, pour que la hausse et la baisse se lisent pareil. Décorative : les
 * chiffres sont écrits dessous.
 */
function TrajectoryLine({ values, years }: { values: number[]; years: readonly number[] }) {
  const path = [0, ...values];
  const reach = Math.max(...path.map(Math.abs)) || 1;
  const xOf = (index: number) => MARGIN + (index / (path.length - 1)) * (VIEW_WIDTH - 2 * MARGIN);
  const yOf = (value: number) => VIEW_HEIGHT / 2 - (value / reach) * (VIEW_HEIGHT / 2 - MARGIN);
  const line = path
    .map(
      (value, index) =>
        `${index === 0 ? "M" : "L"}${xOf(index).toFixed(1)},${yOf(value).toFixed(1)}`,
    )
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${String(VIEW_WIDTH)} ${String(VIEW_HEIGHT)}`}
      aria-hidden="true"
      className="h-auto w-full"
    >
      <line
        x1={0}
        x2={VIEW_WIDTH}
        y1={VIEW_HEIGHT / 2}
        y2={VIEW_HEIGHT / 2}
        stroke="var(--grid-line)"
        strokeDasharray="3 3"
      />
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" />
      {years.map((year, index) => (
        <circle
          key={year}
          cx={xOf(index + 1)}
          cy={yOf(path[index + 1] ?? 0)}
          r={DOT_RADIUS}
          fill="var(--accent)"
          stroke="var(--surface-1)"
          strokeWidth={1}
        />
      ))}
    </svg>
  );
}

/**
 * Les trajectoires d'un scénario, une par variable, sur ses années (EXT-169) : la forme du choc
 * d'un coup d'œil, ses chiffres année par année, et la marque des variables que le modèle a
 * déduites par les liens estimés (EXT-167).
 */
export function ShockTrajectories({
  label,
  shocks,
  years,
  derived = [],
}: {
  label: string;
  shocks: ShockResponse[];
  /** Les années du scénario, lues seulement (EXT-70). */
  years: readonly number[];
  derived?: readonly string[];
}) {
  return (
    <ul aria-label={label} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {shocks.map((shock) => (
        <li
          key={shock.variable}
          className="flex flex-col gap-2 rounded-card border border-border p-3"
        >
          <span className="flex items-baseline justify-between gap-2">
            <span className="text-sm text-text">{shock.label}</span>
            {derived.includes(shock.variable) && (
              <span className="text-xs text-accent-text">Déduite</span>
            )}
          </span>
          <TrajectoryLine values={shock.values.slice(0, years.length)} years={years} />
          <dl className="grid grid-cols-3 gap-1 text-xs">
            {years.map((year, index) => (
              <div key={year} className="flex flex-col">
                <dt className="font-numeric text-text-muted">{String(year)}</dt>
                <dd className="font-numeric text-text">
                  {shockValue(shock.unit, shock.values[index] ?? 0)}
                </dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}
