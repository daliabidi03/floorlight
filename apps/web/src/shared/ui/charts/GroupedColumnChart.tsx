import { type KeyboardEvent, useId, useState } from "react";

import { useElementWidth } from "@/shared/lib/use-element-width";

import { niceTicks } from "./chart-scale";

export interface ColumnGroup {
  key: string;
  /** Étiquette courte de l'axe (« BIAT », « Groupe conv. (19) »). */
  axisLabel: string;
  /** Le nom entier, dans l'infobulle. */
  title: string;
  /** Une valeur par série, dans l'ordre de `series`. */
  values: number[];
  /** Le groupe mis en avant (la banque affichée) : nom en gras et repère sous l'axe. */
  isHighlighted?: boolean;
  /** Une précision de l'infobulle (« Groupe publié par la BCT », « Banque fictive »). */
  note?: string;
}

export interface ColumnSeries {
  key: string;
  label: string;
  /** Rang de la couleur dans la palette des graphiques (docs/02 §3). */
  colorRank: number;
}

interface GroupedColumnChartProps {
  /** Ce que montre le graphique, lu par les lecteurs d'écran. */
  label: string;
  groups: ColumnGroup[];
  series: ColumnSeries[];
  formatValue: (value: number) => string;
  /** Un seuil commun (le minimum réglementaire), en tirets. */
  reference?: { value: number; label: string };
  height?: number;
}

const FALLBACK_WIDTH = 520;
const DEFAULT_HEIGHT = 220;
const MARGIN = { top: 20, right: 8, bottom: 40, left: 44 };
/** Colonnes fines, collées dans leur groupe à 2 px (skill dataviz : espace de surface). */
const MAX_COLUMN_WIDTH = 28;
const COLUMN_GAP = 2;
const GROUP_SHARE_OF_BAND = 0.72;
const CORNER_RADIUS = 4;
const TICK_LABEL_GAP = 6;
const AXIS_LABEL_OFFSET = 16;
/** En dessous de cette largeur de colonne, la valeur ne tient pas au-dessus : l'infobulle suffit. */
const MIN_WIDTH_FOR_VALUES = 22;
const VALUE_OFFSET = 4;
const TOOLTIP_HALF_WIDTH = 96;
/** Largeur moyenne d'un caractère de l'axe (11 px) : le nom est coupé à la largeur de son groupe. */
// Libellé de l'axe en 12 px (EXT-241, partie D)
const AXIS_CHARACTER_WIDTH = 6.8;
const MIN_AXIS_CHARACTERS = 6;
const COLORS = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5", "--chart-6"];

function colorOf(rank: number): string {
  return `var(${COLORS[rank % COLORS.length] ?? "--chart-5"})`;
}

function shortened(text: string, maxCharacters: number): string {
  return text.length > maxCharacters ? `${text.slice(0, maxCharacters - 1)}…` : text;
}

/** Une colonne au bout arrondi de 4 px, carrée sur la ligne de base. */
function columnPath(x: number, top: number, width: number, baseline: number): string {
  const radius = Math.max(0, Math.min(CORNER_RADIUS, width / 2, baseline - top));
  return [
    `M ${String(x)} ${String(baseline)}`,
    `V ${String(top + radius)}`,
    `Q ${String(x)} ${String(top)} ${String(x + radius)} ${String(top)}`,
    `H ${String(x + width - radius)}`,
    `Q ${String(x + width)} ${String(top)} ${String(x + width)} ${String(top + radius)}`,
    `V ${String(baseline)}`,
    "Z",
  ].join(" ");
}

/**
 * Colonnes groupées (EXT-221) : pour chaque groupe, une colonne par série, côte à côte, à partir de
 * 0. Une légende nomme les séries ; la valeur s'écrit au-dessus de chaque colonne quand elle tient.
 * Infobulle au survol et au clavier (flèches), annoncée aux lecteurs d'écran. Le tableau des mêmes
 * données reste à côté.
 */
export function GroupedColumnChart({
  label,
  groups,
  series,
  formatValue,
  reference,
  height = DEFAULT_HEIGHT,
}: GroupedColumnChartProps) {
  const [containerRef, width] = useElementWidth<HTMLDivElement>(FALLBACK_WIDTH);
  const [active, setActive] = useState<number | null>(null);
  const hintId = useId();
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = height - MARGIN.top - MARGIN.bottom;
  const baseline = MARGIN.top + plotHeight;
  const highest = Math.max(0, ...groups.flatMap((group) => group.values), reference?.value ?? 0);
  const ticks = niceTicks(highest);
  const top = ticks.at(-1) ?? 1;
  const band = groups.length === 0 ? 0 : plotWidth / groups.length;
  const columnWidth = Math.min(
    MAX_COLUMN_WIDTH,
    Math.max(2, (band * GROUP_SHARE_OF_BAND - COLUMN_GAP * (series.length - 1)) / series.length),
  );
  const groupWidth = columnWidth * series.length + COLUMN_GAP * (series.length - 1);
  const axisCharacters = Math.max(MIN_AXIS_CHARACTERS, Math.floor(band / AXIS_CHARACTER_WIDTH));
  const yOf = (value: number) => baseline - (Math.max(0, value) / top) * plotHeight;
  const activeGroup = active === null ? undefined : groups[active];

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = groups.length - 1;
    const moves: Record<string, number> = {
      ArrowLeft: Math.max(0, (active ?? 0) - 1),
      ArrowRight: Math.min(last, (active ?? -1) + 1),
      Home: 0,
      End: last,
    };
    const next = moves[event.key];
    if (next !== undefined && last >= 0) {
      event.preventDefault();
      setActive(next);
    }
  }

  return (
    <div ref={containerRef} className="flex flex-col gap-3">
      <ul aria-label="Légende" className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-text">
        {series.map((item) => (
          <li key={item.key} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-3 shrink-0 rounded-[3px]"
              style={{ background: colorOf(item.colorRank) }}
            />
            {item.label}
          </li>
        ))}
        {reference !== undefined && (
          <li className="flex items-center gap-2 text-text-muted">
            <svg width="20" height="10" aria-hidden="true" className="shrink-0">
              <line
                x1="0"
                x2="20"
                y1="5"
                y2="5"
                stroke="var(--text-muted)"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            </svg>
            {reference.label}
          </li>
        )}
      </ul>
      <div className="relative">
        <div
          role="group"
          aria-label={`Graphique : ${label.charAt(0).toLowerCase()}${label.slice(1)}`}
          aria-describedby={hintId}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onFocus={() => {
            setActive((current) => current ?? 0);
          }}
          onBlur={() => {
            setActive(null);
          }}
          onPointerLeave={() => {
            setActive(null);
          }}
          className="rounded-field focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <svg width={width} height={height} aria-hidden="true" className="block max-w-full">
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={MARGIN.left}
                  x2={MARGIN.left + plotWidth}
                  y1={yOf(tick)}
                  y2={yOf(tick)}
                  stroke="var(--grid-line)"
                  strokeWidth={1}
                />
                <text
                  x={MARGIN.left - TICK_LABEL_GAP}
                  y={yOf(tick)}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="fill-text-muted font-numeric text-xs"
                >
                  {formatValue(tick)}
                </text>
              </g>
            ))}
            {groups.map((group, index) => {
              const x = MARGIN.left + index * band;
              const start = x + (band - groupWidth) / 2;
              return (
                <g key={group.key}>
                  {index === active && (
                    <rect
                      x={x}
                      y={MARGIN.top}
                      width={band}
                      height={plotHeight}
                      fill="var(--surface-2)"
                    />
                  )}
                  {group.values.map((value, rank) => {
                    const columnX = start + rank * (columnWidth + COLUMN_GAP);
                    const color = colorOf(series[rank]?.colorRank ?? rank);
                    return (
                      <g key={series[rank]?.key ?? rank}>
                        {value > 0 && (
                          <path
                            d={columnPath(columnX, yOf(value), columnWidth, baseline)}
                            fill={color}
                          />
                        )}
                        {columnWidth >= MIN_WIDTH_FOR_VALUES && (
                          <text
                            x={columnX + columnWidth / 2}
                            y={yOf(value) - VALUE_OFFSET}
                            textAnchor="middle"
                            className="fill-text font-numeric text-xs"
                          >
                            {formatValue(value)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                  <text
                    x={x + band / 2}
                    y={baseline + AXIS_LABEL_OFFSET}
                    textAnchor="middle"
                    className={
                      group.isHighlighted === true
                        ? "fill-text text-xs font-semibold"
                        : "fill-text-muted text-xs"
                    }
                  >
                    {shortened(group.axisLabel, axisCharacters)}
                  </text>
                  {/* La banque affichée : un trait sous son nom, en plus du gras (jamais la couleur seule) */}
                  {group.isHighlighted === true && (
                    <line
                      x1={x + band / 2 - 12}
                      x2={x + band / 2 + 12}
                      y1={baseline + AXIS_LABEL_OFFSET + 8}
                      y2={baseline + AXIS_LABEL_OFFSET + 8}
                      stroke="var(--accent)"
                      strokeWidth={2}
                    />
                  )}
                  <rect
                    x={x}
                    y={MARGIN.top}
                    width={band}
                    height={plotHeight}
                    fill="transparent"
                    onPointerEnter={() => {
                      setActive(index);
                    }}
                  />
                </g>
              );
            })}
            {reference !== undefined && (
              <line
                x1={MARGIN.left}
                x2={MARGIN.left + plotWidth}
                y1={yOf(reference.value)}
                y2={yOf(reference.value)}
                stroke="var(--text-muted)"
                strokeWidth={1.5}
                strokeDasharray="4 3"
                pointerEvents="none"
              />
            )}
          </svg>
          <p id={hintId} className="sr-only">
            Flèches gauche et droite pour lire chaque groupe.
          </p>
        </div>
        {activeGroup !== undefined && active !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 min-w-44 -translate-x-1/2 rounded-field border border-border bg-surface-1 px-3 py-2 text-sm shadow-sm"
            style={{
              left: Math.min(
                Math.max(MARGIN.left + (active + 0.5) * band, TOOLTIP_HALF_WIDTH),
                Math.max(TOOLTIP_HALF_WIDTH, width - TOOLTIP_HALF_WIDTH),
              ),
            }}
          >
            <p className="font-medium text-text">{activeGroup.title}</p>
            {activeGroup.note !== undefined && (
              <p className="text-xs text-text-muted">{activeGroup.note}</p>
            )}
            <ul className="mt-1 flex flex-col gap-0.5">
              {series.map((item, rank) => (
                <li key={item.key} className="flex items-center justify-between gap-3">
                  <span className="text-text-muted">{item.label}</span>
                  <span className="font-numeric text-text">
                    {formatValue(activeGroup.values[rank] ?? 0)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {activeGroup === undefined
          ? ""
          : [
              activeGroup.title,
              ...series.map(
                (item, rank) => `${item.label} ${formatValue(activeGroup.values[rank] ?? 0)}`,
              ),
            ].join(", ")}
      </p>
    </div>
  );
}
