import { useState } from "react";

import { classNames } from "@/shared/lib/class-names";

export interface DonutSlice {
  key: string;
  label: string;
  /** Valeur positive : la part de l'anneau. */
  value: number;
  /** Le montant écrit (« 3 091 MDT ») et la part écrite (« 62,4 % »), dans la légende. */
  valueText: string;
  shareText: string;
  /** Rang de la couleur dans la palette des graphiques : la couleur suit la part, pas son rang. */
  colorRank: number;
  /**
   * Une couleur propre à l'entité, quand elle en a déjà une ailleurs (les rayons des classes
   * d'actifs d'un portefeuille, EXT-228) : elle remplace celle du rang.
   */
  color?: string;
}

interface DonutChartProps {
  /** Ce que montre le graphique, lu par les lecteurs d'écran. */
  label: string;
  slices: DonutSlice[];
  /** Le total écrit au centre (« 3 739 MDT ») et ce qu'il est (« Pertes »). */
  totalText: string;
  totalLabel: string;
  size?: number;
  /**
   * La légende écrit le montant et la part de chacune (par défaut). Sans : seulement la couleur et
   * le nom, quand un tableau à côté donne déjà les chiffres (EXT-236-R2) ; survoler une ligne écrit
   * toujours sa valeur au centre, et le nom lu de l'anneau les garde.
   */
  hasLegendValues?: boolean;
}

const DEFAULT_SIZE = 168;
/** Jusqu'à cette taille, la valeur du centre passe en 14 px. */
const COMPACT_RING_PX = 180;
const RING_WIDTH = 22;
/** L'espace de surface entre deux parts (skill dataviz : 2 px). */
const SLICE_GAP = 2;
/** Le vert du thème d'abord ; la palette reste celle d'Okabe-Ito, lisible par les daltoniens. */
const COLORS = ["--chart-3", "--chart-1", "--chart-2", "--chart-4", "--chart-5", "--chart-6"];

function colorOf(rank: number): string {
  return `var(${COLORS[rank % COLORS.length] ?? "--chart-5"})`;
}

/**
 * Un tout partagé en quelques parts (EXT-220) : un anneau, le total au centre, et une légende qui
 * donne le nom, le montant et la part de chacune : le graphique ne porte jamais seul les chiffres.
 * Survoler ou atteindre au clavier une ligne de la légende met sa part en avant et l'écrit au
 * centre. Six parts au plus (docs/02 §3).
 */
export function DonutChart({
  label,
  slices,
  totalText,
  totalLabel,
  size = DEFAULT_SIZE,
  hasLegendValues = true,
}: DonutChartProps) {
  const [active, setActive] = useState<string | null>(null);
  const radius = (size - RING_WIDTH) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = slices.reduce((sum, slice) => sum + Math.max(0, slice.value), 0);
  const shown = slices.find((slice) => slice.key === active);
  const lengths = slices.map((slice) =>
    total > 0 ? (Math.max(0, slice.value) / total) * circumference : 0,
  );
  // Chaque part commence où finissent les précédentes
  const arcs = slices.map((slice, index) => ({
    slice,
    start: lengths.slice(0, index).reduce((sum, length) => sum + length, 0),
    length: lengths[index] ?? 0,
  }));
  return (
    // L'anneau et sa légende côte à côte quand la case est large, l'un sous l'autre sinon
    <div className="@container">
      <div
        className={classNames(
          "flex flex-col items-center gap-4 @md:flex-row",
          !hasLegendValues && "@md:justify-center @md:gap-10",
        )}
      >
        <div
          className="relative shrink-0"
          style={{ width: size, height: size }}
          role="img"
          aria-label={`${label} : ${slices.map((slice) => `${slice.label} ${slice.valueText}, ${slice.shareText}`).join(" ; ")}`}
        >
          <svg width={size} height={size} aria-hidden="true" className="-rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="var(--surface-2)"
              strokeWidth={RING_WIDTH}
            />
            {arcs.map(({ slice, start, length }) => {
              // Une part seule fait tout l'anneau, sans espace ; sinon 2 px séparent les parts
              const visible = arcs.length === 1 ? length : Math.max(0, length - SLICE_GAP);
              return (
                <circle
                  key={slice.key}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={slice.color ?? colorOf(slice.colorRank)}
                  strokeWidth={active === slice.key ? RING_WIDTH + 4 : RING_WIDTH}
                  strokeDasharray={`${String(visible)} ${String(circumference - visible)}`}
                  strokeDashoffset={-start}
                  opacity={active === null || active === slice.key ? 1 : 0.45}
                  onPointerEnter={() => {
                    setActive(slice.key);
                  }}
                  onPointerLeave={() => {
                    setActive(null);
                  }}
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            {/* Un anneau de 180 px ou moins (EXT-242) : la valeur en 14 px tient dans le trou */}
            <span
              className={classNames(
                "font-numeric text-text",
                size <= COMPACT_RING_PX ? "text-base" : "text-lg",
              )}
            >
              {shown?.valueText ?? totalText}
            </span>
            <span className="max-w-[60%] text-xs text-text-muted">
              {shown?.label ?? totalLabel}
            </span>
          </div>
        </div>
        <ul
          aria-label="Légende"
          className={classNames(
            "flex w-full min-w-0 gap-1 text-sm",
            // Sans valeurs, sur une case étroite : les noms en rangée qui passe à la ligne
            hasLegendValues
              ? "flex-col"
              : "flex-row flex-wrap justify-center gap-x-4 @md:w-auto @md:min-w-40 @md:flex-col @md:justify-start",
          )}
        >
          {slices.map((slice) => (
            <li key={slice.key}>
              <button
                type="button"
                onPointerEnter={() => {
                  setActive(slice.key);
                }}
                onPointerLeave={() => {
                  setActive(null);
                }}
                onFocus={() => {
                  setActive(slice.key);
                }}
                onBlur={() => {
                  setActive(null);
                }}
                className={classNames(
                  "grid items-center gap-x-2 rounded-field px-1 py-1 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent",
                  hasLegendValues
                    ? "w-full grid-cols-[auto_minmax(0,1fr)_auto_auto]"
                    : "w-auto grid-cols-[auto_minmax(0,1fr)] @md:w-full",
                )}
              >
                <span
                  aria-hidden="true"
                  className="size-3 rounded-[3px]"
                  style={{ background: slice.color ?? colorOf(slice.colorRank) }}
                />
                <span className="truncate text-text">{slice.label}</span>
                {hasLegendValues && (
                  <>
                    <span className="font-numeric text-text">{slice.valueText}</span>
                    <span className="w-14 text-right font-numeric text-text-muted">
                      {slice.shareText}
                    </span>
                  </>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
