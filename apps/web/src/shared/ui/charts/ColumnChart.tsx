import { type KeyboardEvent, useId, useState } from "react";

import { useElementWidth } from "@/shared/lib/use-element-width";

import { axisLabelSpace, labelEvery, niceTicks, signedTicks } from "./chart-scale";

export interface Column {
  key: string;
  /** Étiquette courte de l'axe (« 29/10 »). */
  axisLabel: string;
  /** Ce que la colonne représente, en entier (« jeudi 29/10/2026 »). */
  title: string;
  value: number;
  /** Lignes de détail de l'infobulle (« dont 34 exécutés »). */
  details?: string[];
}

interface ColumnChartProps {
  /** Ce que montre le graphique, lu par les lecteurs d'écran. */
  label: string;
  columns: Column[];
  formatValue: (value: number) => string;
  height?: number;
  /**
   * Des valeurs des deux signes (rendements mensuels, ADR-104 D8) : les colonnes partent de zéro,
   * vers le haut en couleur de gain, vers le bas en couleur de perte ; le signe reste écrit dans
   * l'infobulle et le tableau, la couleur n'est jamais seule.
   */
  isSigned?: boolean;
}

const FALLBACK_WIDTH = 640;
const DEFAULT_HEIGHT = 200;
const MARGIN = { top: 8, right: 8, bottom: 24, left: 40 };
/** Barres fines : jamais plus de 24 px, le reste de la place est de l'air (docs/02 §6). */
const MAX_BAR_WIDTH = 24;
const BAR_SHARE_OF_BAND = 0.7;
const CORNER_RADIUS = 4;
const TICK_LABEL_GAP = 6;
const AXIS_LABEL_OFFSET = 16;
/** L'infobulle reste dans le graphique : demi-largeur, écart au-dessus de la colonne, hauteur. */
const TOOLTIP_HALF_WIDTH = 72;
const TOOLTIP_GAP = 8;
const TOOLTIP_MIN_TOP = 56;

/** Une colonne au bout arrondi de 4 px, carrée sur la ligne de base. */
function columnPath(x: number, top: number, width: number, baseline: number): string {
  const radius = Math.min(CORNER_RADIUS, width / 2, baseline - top);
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

/** Une colonne négative : carrée sur la ligne de zéro, au bout arrondi de 4 px en bas. */
function negativeColumnPath(x: number, bottom: number, width: number, zero: number): string {
  const radius = Math.min(CORNER_RADIUS, width / 2, bottom - zero);
  return [
    `M ${String(x)} ${String(zero)}`,
    `V ${String(bottom - radius)}`,
    `Q ${String(x)} ${String(bottom)} ${String(x + radius)} ${String(bottom)}`,
    `H ${String(x + width - radius)}`,
    `Q ${String(x + width)} ${String(bottom)} ${String(x + width)} ${String(bottom - radius)}`,
    `V ${String(zero)}`,
    "Z",
  ].join(" ");
}

/**
 * Colonnes d'une seule série dans le temps (docs/02 §6 : l'évolution, les barres partent de 0).
 * Une seule teinte, des graduations rondes. Chaque colonne a son infobulle au survol et au
 * clavier : le graphique prend le focus, les flèches passent d'une colonne à l'autre, et ce qui
 * est lu est annoncé. Le tableau des données reste à côté (ChartCard).
 */
export function ColumnChart({
  label,
  columns,
  formatValue,
  height = DEFAULT_HEIGHT,
  isSigned = false,
}: ColumnChartProps) {
  const [containerRef, width] = useElementWidth<HTMLDivElement>(FALLBACK_WIDTH);
  const [active, setActive] = useState<number | null>(null);
  const hintId = useId();
  const values = columns.map((column) => column.value);
  const ticks = isSigned
    ? signedTicks(Math.min(0, ...values), Math.max(0, ...values))
    : niceTicks(Math.max(0, ...values));
  // La plus longue graduation tient entière (« +10,0 % » était rognée à 40 px, ADR-104 D8)
  const left = axisLabelSpace(ticks.map(formatValue), TICK_LABEL_GAP, MARGIN.left);
  const plotWidth = Math.max(0, width - left - MARGIN.right);
  const plotHeight = height - MARGIN.top - MARGIN.bottom;
  const baseline = MARGIN.top + plotHeight;
  const top = ticks.at(-1) ?? 1;
  const bottom = Math.min(0, ticks[0] ?? 0);
  const band = columns.length === 0 ? 0 : plotWidth / columns.length;
  const barWidth = Math.min(MAX_BAR_WIDTH, band * BAR_SHARE_OF_BAND);
  const every = labelEvery(columns.length, plotWidth);
  const yOf = (value: number) => baseline - ((value - bottom) / (top - bottom)) * plotHeight;
  const zero = yOf(0);
  const activeColumn = active === null ? undefined : columns[active];

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = columns.length - 1;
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
    <div ref={containerRef} className="relative">
      <div
        role="group"
        // Distinct du tableau des mêmes données, qui porte le titre seul
        aria-label={`Graphique : ${label.charAt(0).toLowerCase()}${label.slice(1)}`}
        aria-describedby={hintId}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onFocus={() => {
          setActive((current) => current ?? Math.max(0, columns.length - 1));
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
                x1={left}
                x2={left + plotWidth}
                y1={yOf(tick)}
                y2={yOf(tick)}
                stroke="var(--grid-line)"
                strokeWidth={1}
              />
              <text
                x={left - TICK_LABEL_GAP}
                y={yOf(tick)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-text-muted font-numeric text-[11px]"
              >
                {formatValue(tick)}
              </text>
            </g>
          ))}
          {isSigned && (
            // La ligne de zéro, plus marquée que la grille : le sens d'une colonne se lit contre elle
            <line
              x1={left}
              x2={left + plotWidth}
              y1={zero}
              y2={zero}
              stroke="var(--text-faint)"
              strokeWidth={1}
            />
          )}
          {columns.map((column, index) => {
            const x = left + index * band;
            return (
              <g key={column.key}>
                {index === active && (
                  <rect
                    x={x}
                    y={MARGIN.top}
                    width={band}
                    height={plotHeight}
                    fill="var(--surface-2)"
                  />
                )}
                {column.value > 0 && (
                  <path
                    d={columnPath(x + (band - barWidth) / 2, yOf(column.value), barWidth, zero)}
                    fill={isSigned ? "var(--gain)" : "var(--chart-5)"}
                  />
                )}
                {column.value < 0 && (
                  <path
                    d={negativeColumnPath(
                      x + (band - barWidth) / 2,
                      yOf(column.value),
                      barWidth,
                      zero,
                    )}
                    fill="var(--loss)"
                  />
                )}
                {index % every === 0 && (
                  <text
                    x={x + band / 2}
                    y={baseline + AXIS_LABEL_OFFSET}
                    textAnchor="middle"
                    className="fill-text-muted font-numeric text-[11px]"
                  >
                    {column.axisLabel}
                  </text>
                )}
                {/* Zone de survol : toute la bande, plus large que la colonne */}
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
        </svg>
        <p id={hintId} className="sr-only">
          Flèches gauche et droite pour lire chaque colonne.
        </p>
      </div>
      {activeColumn !== undefined && active !== null && (
        <div
          className="pointer-events-none absolute z-10 min-w-36 -translate-x-1/2 -translate-y-full rounded-field border border-border bg-surface-1 px-3 py-2 text-sm shadow-sm"
          style={{
            left: Math.min(
              Math.max(left + (active + 0.5) * band, TOOLTIP_HALF_WIDTH),
              Math.max(TOOLTIP_HALF_WIDTH, width - TOOLTIP_HALF_WIDTH),
            ),
            top: Math.max(yOf(Math.max(0, activeColumn.value)) - TOOLTIP_GAP, TOOLTIP_MIN_TOP),
          }}
        >
          <p className="font-numeric font-semibold text-text">{formatValue(activeColumn.value)}</p>
          <p className="text-text-muted">{activeColumn.title}</p>
          {activeColumn.details?.map((detail) => (
            <p key={detail} className="text-xs text-text-muted">
              {detail}
            </p>
          ))}
        </div>
      )}
      <p aria-live="polite" className="sr-only">
        {activeColumn === undefined
          ? ""
          : [
              activeColumn.title,
              formatValue(activeColumn.value),
              ...(activeColumn.details ?? []),
            ].join(", ")}
      </p>
    </div>
  );
}
