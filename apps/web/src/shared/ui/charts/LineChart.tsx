import { type KeyboardEvent, type PointerEvent, useId, useState } from "react";

import type { Trend } from "@/shared/lib/trend";
import { useElementWidth } from "@/shared/lib/use-element-width";

import { ChartReveal } from "../motion/ChartReveal";
import {
  axisLabelSpace,
  distinctAxisLabels,
  placeAxisLabels,
  labelEvery,
  niceRangeTicks,
} from "./chart-scale";
import {
  areaPath,
  indexAt,
  lastValue,
  linePath,
  scaleX,
  scaleY,
  spreadLabels,
} from "./line-chart-geometry";

export interface LineSeries {
  key: string;
  label: string;
  /** Une valeur par jour de `dates` ; null quand la série n'a pas de valeur ce jour-là. */
  values: (number | null)[];
  /**
   * Le rang de sa couleur et de ses tirets, quand il ne suit pas l'ordre des séries (la solvabilité
   * en bleu, la liquidité en vert) : la couleur suit la série, jamais sa place (skill dataviz).
   */
  colorRank?: number;
}

interface LineChartProps {
  /** Ce que montre le graphique, lu par les lecteurs d'écran. */
  label: string;
  /** Jours de l'axe horizontal, au format ISO (2026-10-27). */
  dates: string[];
  /** Au plus 6 séries (docs/02 §3), dans l'ordre fixe des couleurs. */
  series: LineSeries[];
  /** Valeur complète, dans l'infobulle (« 10 970,19 USD »). */
  formatValue: (value: number) => string;
  /** Valeur courte, sur l'axe vertical (« 10 970 »). */
  formatAxisValue: (value: number) => string;
  /** Jour court, sur l'axe horizontal (« 03/2025 »). */
  formatAxisDate: (day: string) => string;
  /** Jour complet, dans l'infobulle (« lundi 27/10/2026 »). */
  formatDate: (day: string) => string;
  height?: number;
  /**
   * Une seule série en courbe remplie (résumé des marchés) : couleur du sens de la variation, et
   * ligne pointillée de la valeur de départ de la période.
   */
  area?: {
    trend: Trend;
    reference?: number;
    referenceLabel?: string;
    /**
     * La valeur vers laquelle l'aire se remplit, au lieu du bas du tracé (courbe de drawdown sous
     * zéro, ADR-104 D8) : l'aire va de cette ligne à la courbe, plus dense loin d'elle.
     */
    fillsTo?: number;
  };
  /** Message d'aide lu au clavier, si les points ne sont pas des séances. */
  keyboardHint?: string;
  /** Un seuil commun à toutes les séries (le minimum réglementaire), en tirets, nommé au bout. */
  reference?: { value: number; label: string };
  /** Au bout de chaque courbe, sa dernière valeur avec son nom (EXT-219). */
  showEndValues?: boolean;
  /** Légende cliquable : chaque série se masque et se remontre ; la dernière visible reste. */
  isToggleable?: boolean;
}

const FALLBACK_WIDTH = 640;
const DEFAULT_HEIGHT = 300;
const MARGIN = { top: 12, bottom: 28, left: 64 };
const RIGHT_WITHOUT_LABELS = 12;
/** Place des étiquettes au bout des courbes (au plus 4 séries étiquetées, docs/02 §6). */
const RIGHT_WITH_LABELS = 176;
const MAX_DIRECT_LABELS = 4;
/** Sous cette largeur (téléphone), les noms au bout des courbes écraseraient le tracé : la légende suffit. */
const MIN_WIDTH_FOR_DIRECT_LABELS = 560;
const LABEL_GAP = 16;
const LABEL_OFFSET = 8;
// Assez pour distinguer « Banque conventionnelle A » de « Banque conventionnelle C »
const LABEL_MAX_CHARACTERS = 26;
const TICK_LABEL_GAP = 8;
const AXIS_LABEL_OFFSET = 18;
const AXIS_LABEL_WIDTH = 64;
/** Pas des touches Page précédente / suivante : un mois de séances. */
const PAGE_STEP = 21;
const MARKER_RADIUS = 4;
const TOOLTIP_WIDTH = 280;
const TOOLTIP_GAP = 12;
/** Couleurs de docs/02 §3, dans leur ordre ; chaque série a aussi ses tirets (jamais la couleur seule). */
const SERIES_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
];
const SERIES_DASHES = [undefined, "7 4", "2 3", "9 3 2 3", "1 4", "12 4"];

const AREA_COLORS: Record<Trend, string> = {
  up: "var(--gain)",
  down: "var(--loss)",
  flat: "var(--chart-5)",
};

function colorOf(rank: number): string {
  return SERIES_COLORS[rank % SERIES_COLORS.length] ?? "var(--chart-5)";
}

function dashOf(rank: number): string | undefined {
  return SERIES_DASHES[rank % SERIES_DASHES.length];
}

function shortened(text: string): string {
  return text.length > LABEL_MAX_CHARACTERS ? `${text.slice(0, LABEL_MAX_CHARACTERS - 1)}…` : text;
}

/** Échantillon de la légende : le même trait que la courbe (couleur et tirets). */
function SeriesSwatch({ rank }: { rank: number }) {
  return (
    <svg width="24" height="10" aria-hidden="true" className="shrink-0">
      <line
        x1="0"
        x2="24"
        y1="5"
        y2="5"
        stroke={colorOf(rank)}
        strokeWidth="2"
        strokeDasharray={dashOf(rank)}
      />
    </svg>
  );
}

/**
 * Courbes de plusieurs séries dans le temps (docs/02 §6 ; skill dataviz) : une couleur et un tracé
 * de tirets fixes par série, une légende, les noms au bout des courbes jusqu'à 4 séries, une
 * graduation ronde sans partir de 0. Réticule et infobulle au survol **et au clavier** (flèches,
 * Page précédente / suivante, Début, Fin), annoncés aux lecteurs d'écran. Les courbes se dessinent
 * de gauche à droite à leur apparition (ChartReveal). Le tableau des données est à côté (ChartCard).
 */
export function LineChart({
  label,
  dates,
  series: allSeries,
  formatValue,
  formatAxisValue,
  formatAxisDate,
  formatDate,
  height = DEFAULT_HEIGHT,
  area,
  keyboardHint,
  reference,
  showEndValues = false,
  isToggleable = false,
}: LineChartProps) {
  const [containerRef, width] = useElementWidth<HTMLDivElement>(FALLBACK_WIDTH);
  const [hiddenKeys, setHiddenKeys] = useState<string[]>([]);
  // Chaque série garde son rang de couleur, même quand une autre est masquée
  const ranked = allSeries.map((item, index) => ({ ...item, rank: item.colorRank ?? index }));
  const series = ranked.filter((item) => !hiddenKeys.includes(item.key));
  const [active, setActive] = useState<number | null>(null);
  const hintId = useId();
  const gradientId = useId();
  const strokeOf = (rank: number) => (area === undefined ? colorOf(rank) : AREA_COLORS[area.trend]);
  // Une courbe remplie seule est nommée par le titre de sa carte : pas de nom au bout
  const hasDirectLabels =
    area === undefined &&
    series.length <= MAX_DIRECT_LABELS &&
    width >= MIN_WIDTH_FOR_DIRECT_LABELS;
  const right = hasDirectLabels ? RIGHT_WITH_LABELS : RIGHT_WITHOUT_LABELS;
  const values = [
    ...series.flatMap((item) => item.values.filter((value) => value !== null)),
    ...(area?.reference === undefined ? [] : [area.reference]),
    ...(reference === undefined ? [] : [reference.value]),
  ];
  const ticks =
    values.length === 0 ? [0, 1] : niceRangeTicks(Math.min(...values), Math.max(...values));
  const left = axisLabelSpace(ticks.map(formatAxisValue), TICK_LABEL_GAP, MARGIN.left);
  const plotWidth = Math.max(0, width - left - right);
  const plotHeight = height - MARGIN.top - MARGIN.bottom;
  const baseline = MARGIN.top + plotHeight;
  const low = ticks[0] ?? 0;
  const high = ticks.at(-1) ?? 1;
  const count = dates.length;
  const xOf = (index: number) => scaleX(index, count, left, plotWidth);
  const yOf = (value: number) => scaleY(value, low, high, baseline, plotHeight);
  const every = labelEvery(count, plotWidth, AXIS_LABEL_WIDTH);
  // Mémorisés par le React Compiler : les tracés ne sont refaits qu'avec les données ou la taille
  const paths = series.map((item) => linePath(item.values, xOf, yOf));
  const ends = series.map((item) => lastValue(item.values));
  const labelYs = spreadLabels(
    ends.map((end) => (end === null ? baseline : yOf(end.value))),
    LABEL_GAP,
    MARGIN.top,
    baseline,
  );

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = dates.length - 1;
    const current = active ?? last;
    const moves: Record<string, number> = {
      ArrowLeft: current - 1,
      ArrowRight: current + 1,
      PageUp: current - PAGE_STEP,
      PageDown: current + PAGE_STEP,
      Home: 0,
      End: last,
    };
    const next = moves[event.key];
    if (next !== undefined && last >= 0) {
      event.preventDefault();
      setActive(Math.min(last, Math.max(0, next)));
    }
  }

  function onPointerMove(event: PointerEvent<SVGRectElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - bounds.left + left;
    setActive(indexAt(x, left, plotWidth, count));
  }

  const activeDay = active === null ? undefined : dates[active];
  const activeX = active === null ? 0 : xOf(active);
  // L'infobulle se place à droite du réticule, ou à sa gauche quand la place manque ; jamais plus
  // large que le graphique (téléphone)
  const tooltipWidth = Math.min(TOOLTIP_WIDTH, width);
  const tooltipLeft =
    activeX + TOOLTIP_GAP + tooltipWidth > width
      ? Math.max(0, activeX - TOOLTIP_GAP - tooltipWidth)
      : activeX + TOOLTIP_GAP;

  return (
    <div ref={containerRef} className="flex flex-col gap-3">
      {ranked.length >= 2 && (
        <ul aria-label="Légende" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {ranked.map((item) => {
            const isShown = !hiddenKeys.includes(item.key);
            return (
              <li key={item.key} className="flex items-center gap-2 text-text">
                {isToggleable ? (
                  // Masquer une série : jamais la dernière visible, le graphique ne reste pas vide
                  <button
                    type="button"
                    aria-pressed={isShown}
                    disabled={isShown && series.length === 1}
                    onClick={() => {
                      setHiddenKeys(
                        isShown
                          ? [...hiddenKeys, item.key]
                          : hiddenKeys.filter((key) => key !== item.key),
                      );
                    }}
                    className="inline-flex min-h-8 items-center gap-2 rounded-field px-1 text-text aria-[pressed=false]:text-text-muted aria-[pressed=false]:line-through focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <SeriesSwatch rank={item.rank} />
                    {item.label}
                  </button>
                ) : (
                  <>
                    <SeriesSwatch rank={item.rank} />
                    {item.label}
                  </>
                )}
              </li>
            );
          })}
          {reference !== undefined && (
            <li className="flex items-center gap-2 text-text-muted">
              <svg width="24" height="10" aria-hidden="true" className="shrink-0">
                <line
                  x1="0"
                  x2="24"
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
      )}
      <div className="relative">
        <div
          role="group"
          aria-label={`Graphique : ${label.charAt(0).toLowerCase()}${label.slice(1)}`}
          aria-describedby={hintId}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onFocus={() => {
            setActive((current) => current ?? Math.max(0, dates.length - 1));
          }}
          onBlur={() => {
            setActive(null);
          }}
          className="rounded-field focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ChartReveal>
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
                    {formatAxisValue(tick)}
                  </text>
                </g>
              ))}
              {/* Centrés, alignés sur le bord droit près de lui, jamais l'un sur l'autre (EXT-232) */}
              {placeAxisLabels(
                distinctAxisLabels(dates, every, formatAxisDate),
                xOf,
                left + plotWidth,
                AXIS_LABEL_WIDTH,
                count - 1,
              ).map(({ index, label, x, anchor }) => (
                <text
                  key={index}
                  x={x}
                  y={baseline + AXIS_LABEL_OFFSET}
                  textAnchor={anchor}
                  className="fill-text-muted font-numeric text-[11px]"
                >
                  {label}
                </text>
              ))}
              {area !== undefined && series[0] !== undefined && (
                <>
                  <defs>
                    <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor={AREA_COLORS[area.trend]}
                        stopOpacity={area.fillsTo === undefined ? 0.3 : 0.05}
                      />
                      <stop
                        offset="100%"
                        stopColor={AREA_COLORS[area.trend]}
                        stopOpacity={area.fillsTo === undefined ? 0 : 0.35}
                      />
                    </linearGradient>
                  </defs>
                  <path
                    d={areaPath(
                      series[0].values,
                      xOf,
                      yOf,
                      area.fillsTo === undefined ? baseline : yOf(area.fillsTo),
                    )}
                    fill={`url(#${gradientId})`}
                  />
                  {area.reference !== undefined && (
                    <line
                      x1={left}
                      x2={left + plotWidth}
                      y1={yOf(area.reference)}
                      y2={yOf(area.reference)}
                      stroke="var(--text-muted)"
                      strokeWidth={1}
                      strokeDasharray="3 4"
                    />
                  )}
                </>
              )}
              {reference !== undefined && (
                <line
                  x1={left}
                  x2={left + plotWidth}
                  y1={yOf(reference.value)}
                  y2={yOf(reference.value)}
                  stroke="var(--text-muted)"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />
              )}
              {paths.map((path, index) => {
                const rank = series[index]?.rank ?? index;
                return (
                  <path
                    key={series[index]?.key ?? index}
                    d={path}
                    fill="none"
                    stroke={strokeOf(rank)}
                    strokeWidth={2}
                    strokeDasharray={area === undefined ? dashOf(rank) : undefined}
                    strokeLinejoin="round"
                  />
                );
              })}
              {hasDirectLabels &&
                series.map((item, index) => {
                  const end = ends[index];
                  if (end === null || end === undefined) {
                    return null;
                  }
                  return (
                    <text
                      key={item.key}
                      x={left + plotWidth + LABEL_OFFSET}
                      y={labelYs[index]}
                      dominantBaseline="middle"
                      className="fill-text text-xs"
                    >
                      {showEndValues
                        ? `${shortened(item.label)} ${formatValue(end.value)}`
                        : shortened(item.label)}
                    </text>
                  );
                })}
              {active !== null && (
                <g>
                  <line
                    x1={activeX}
                    x2={activeX}
                    y1={MARGIN.top}
                    y2={baseline}
                    stroke="var(--text-muted)"
                    strokeWidth={1}
                  />
                  {series.map((item) => {
                    const value = item.values[active];
                    return value === null || value === undefined ? null : (
                      <circle
                        key={item.key}
                        cx={activeX}
                        cy={yOf(value)}
                        r={MARKER_RADIUS}
                        fill={strokeOf(item.rank)}
                        stroke="var(--surface-1)"
                        strokeWidth={2}
                      />
                    );
                  })}
                </g>
              )}
              {/* Zone de survol : tout le graphique, plus large que les courbes */}
              <rect
                x={left}
                y={MARGIN.top}
                width={plotWidth}
                height={plotHeight}
                fill="transparent"
                onPointerMove={onPointerMove}
                onPointerLeave={() => {
                  setActive(null);
                }}
              />
            </svg>
          </ChartReveal>
          <p id={hintId} className="sr-only">
            {keyboardHint ??
              "Flèches gauche et droite pour lire chaque séance ; Page précédente et Page suivante pour avancer d'un mois."}
          </p>
        </div>
        {activeDay !== undefined && active !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-field border border-border bg-surface-1 px-3 py-2 text-sm shadow-sm"
            style={{
              width: tooltipWidth,
              left: tooltipLeft,
            }}
          >
            <p className="font-medium text-text">{formatDate(activeDay)}</p>
            <ul className="mt-1 flex flex-col gap-1">
              {series.map((item) => {
                const value = item.values[active];
                return (
                  <li key={item.key} className="flex items-center gap-2">
                    <SeriesSwatch rank={item.rank} />
                    <span className="min-w-0 flex-1 truncate text-text-muted">{item.label}</span>
                    <span className="font-numeric text-text">
                      {value === null || value === undefined ? "—" : formatValue(value)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {activeDay === undefined || active === null
          ? ""
          : [
              formatDate(activeDay),
              ...series.map((item) => {
                const value = item.values[active];
                return `${item.label} ${value === null || value === undefined ? "sans valeur" : formatValue(value)}`;
              }),
            ].join(", ")}
      </p>
    </div>
  );
}
