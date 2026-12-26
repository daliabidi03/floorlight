import {
  CandlestickSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  LineSeries,
  type MouseEventParams,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useEffectEvent, useRef } from "react";

import type { Timeframe } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { ChartReveal } from "@/shared/ui/motion/ChartReveal";

import { type ChartBar, liveChange } from "../utils/chart-data";
import {
  crosshairTimeFormatter,
  minimumMove,
  priceFormatter,
  tickMarkFormatter,
} from "../utils/chart-format";
import {
  addIndicatorSeries,
  type DrawnIndicatorLine,
  INDICATOR_PANE_HEIGHT,
  indicatorLayout,
  ownPaneCount,
  setIndicatorData,
} from "../utils/chart-indicators";
import { type ChartOrderLine, drawOrderLines, priceAtTick } from "../utils/chart-orders";
import { type ChartColors, readChartColors, volumeColor } from "../utils/chart-theme";
import type { ChartIndicator } from "../utils/indicator-data";

export type ChartType = "candles" | "line";

interface PriceChartProps {
  bars: ChartBar[];
  chartType: ChartType;
  timeframe: Timeframe;
  tickSize: string;
  timezone: string;
  /** Bougies visibles à l'ouverture (les autres s'affichent en dézoomant) */
  visibleBars: number;
  /** Description pour les lecteurs d'écran : instrument, unité de temps, période */
  description: string;
  /** Indicateurs techniques (ANA-01) : sur les prix ou chacun dans son panneau */
  indicators?: ChartIndicator[];
  /** Repères posés sur des bougies (séances inhabituelles, IA-PRD-03) */
  markers?: ChartMarker[];
  /** Première et dernière bougies visibles (indices dans `bars`), à chaque zoom ou défilement */
  onVisibleRangeChange?: (range: VisibleRange) => void;
  /** Hauteur du panneau des prix, 360 px par défaut ; plus haute dans un espace de travail (EXT-236). */
  priceHeight?: number;
  /** Ordres en attente, tracés à leur cours (EXT-244) */
  orderLines?: ChartOrderLine[];
  /** Un clic sur le panneau des prix : le cours sous le curseur, au pas de cotation (EXT-244) */
  onPricePick?: (price: string) => void;
}

const NO_INDICATORS: ChartIndicator[] = [];
const NO_MARKERS: ChartMarker[] = [];
const NO_ORDER_LINES: ChartOrderLine[] = [];

/** Un repère au-dessus d'une bougie : `time` est exactement celui d'une bougie du graphique. */
export interface ChartMarker {
  time: number;
  text: string;
  /**
   * « alert » (par défaut) : la couleur d'alerte, pour une séance inhabituelle ; « neutral » : la
   * couleur du texte, pour un repère qui n'alerte de rien (décision de l'agent, EXT-233).
   */
  tone?: "alert" | "neutral";
  /**
   * Une flèche plutôt qu'un point (décisions de l'agent, EXT-233) : « up » sous la bougie, « down »
   * au-dessus. Sans sens, un point au-dessus de la bougie.
   */
  direction?: "up" | "down";
}

export interface VisibleRange {
  first: number;
  last: number;
}

const CHART_HEIGHT = 360;
// L'échelle de prix garde sa largeur pendant le chargement : sans minimum, elle passait de 76 à
// 68 px puis revenait, et la fiche décalait sous les yeux (parcours réel du 19/11/2026)
const PRICE_SCALE_MIN_WIDTH_PX = 80;
// Part du panneau des volumes face à celui des prix (1)
const VOLUME_STRETCH_FACTOR = 0.25;
const ZOOM_FACTOR = 2;
const MIN_VISIBLE_BARS = 10;

type PriceSeries = ISeriesApi<"Candlestick"> | ISeriesApi<"Line">;

interface ChartParts {
  chart: IChartApi;
  price: PriceSeries;
  volume: ISeriesApi<"Histogram"> | null;
  indicators: DrawnIndicatorLine[];
  markers: ISeriesMarkersPluginApi<Time>;
}

function drawMarkers(parts: ChartParts, markers: ChartMarker[], colors: ChartColors) {
  parts.markers.setMarkers(
    markers.map((marker) => ({
      time: marker.time as UTCTimestamp,
      position: marker.direction === "up" ? "belowBar" : "aboveBar",
      shape:
        marker.direction === "up"
          ? "arrowUp"
          : marker.direction === "down"
            ? "arrowDown"
            : "circle",
      color: marker.tone === "neutral" ? colors.neutralMarker : colors.marker,
      text: marker.text,
    })),
  );
}

function priceData(bar: ChartBar, chartType: ChartType) {
  const time = bar.time as UTCTimestamp;
  return chartType === "candles"
    ? { time, open: bar.open, high: bar.high, low: bar.low, close: bar.close }
    : { time, value: bar.close };
}

function volumeData(bar: ChartBar, colors: ChartColors) {
  return {
    time: bar.time as UTCTimestamp,
    value: bar.volume,
    color: volumeColor(bar.close >= bar.open, colors),
  };
}

function seriesColors(chartType: ChartType, colors: ChartColors) {
  return chartType === "candles"
    ? {
        upColor: colors.gain,
        downColor: colors.loss,
        borderUpColor: colors.gain,
        borderDownColor: colors.loss,
        wickUpColor: colors.gain,
        wickDownColor: colors.loss,
      }
    : { color: colors.line };
}

function layoutColors(colors: ChartColors) {
  return {
    layout: {
      background: { type: ColorType.Solid, color: colors.background },
      textColor: colors.text,
      fontFamily: colors.font,
      panes: { separatorColor: colors.grid },
    },
    grid: { vertLines: { color: colors.grid }, horzLines: { color: colors.grid } },
  };
}

/** Ce qui donne sa forme au graphique : le changer recrée le graphique. */
interface ChartShape {
  chartType: ChartType;
  timeframe: Timeframe;
  tickSize: string;
  timezone: string;
  hasVolume: boolean;
}

function buildChart(
  container: HTMLElement,
  shape: ChartShape,
  indicators: ChartIndicator[],
  colors: ChartColors,
): ChartParts {
  const { chartType, timeframe, tickSize, timezone, hasVolume } = shape;
  const chart = createChart(container, {
    height: CHART_HEIGHT,
    autoSize: true,
    // Sans logo sur le graphique : mention et lien exigés par la licence sur « Sources » (ADR-001)
    layout: { ...layoutColors(colors).layout, attributionLogo: false },
    grid: layoutColors(colors).grid,
    // Pas de priceFormatter global : il s'imposerait aussi à l'axe des volumes. Chaque série
    // porte son propre format (prix au pas de cotation, volumes en format court).
    localization: {
      locale: "fr-FR",
      timeFormatter: crosshairTimeFormatter(timeframe, timezone),
    },
    rightPriceScale: { minimumWidth: PRICE_SCALE_MIN_WIDTH_PX },
    timeScale: {
      timeVisible: timeframe === "M1" || timeframe === "M5" || timeframe === "H1",
      tickMarkFormatter: tickMarkFormatter(timeframe, timezone),
    },
  });
  const priceFormat = {
    type: "custom" as const,
    minMove: minimumMove(tickSize),
    formatter: priceFormatter(tickSize),
  };
  const price: PriceSeries =
    chartType === "candles"
      ? chart.addSeries(CandlestickSeries, { ...seriesColors("candles", colors), priceFormat })
      : chart.addSeries(LineSeries, { ...seriesColors("line", colors), priceFormat });
  let volume: ISeriesApi<"Histogram"> | null = null;
  if (hasVolume) {
    volume = chart.addSeries(
      HistogramSeries,
      { priceFormat: { type: "custom", minMove: 1, formatter: formatVolume } },
      1,
    );
    // Proportions plutôt que hauteurs : elles tiennent quand le graphique change de taille
    chart.panes()[1]?.setStretchFactor(VOLUME_STRETCH_FACTOR);
  }
  const firstOwnPane = hasVolume ? 2 : 1;
  const drawn = addIndicatorSeries(chart, indicators, firstOwnPane, colors, tickSize);
  return { chart, price, volume, indicators: drawn, markers: createSeriesMarkers(price, []) };
}

/** Volume de l'axe : « 4 M », « 850 k » (format court fr-FR). */
const VOLUME_FORMAT = new Intl.NumberFormat("fr-FR", { notation: "compact" });

function formatVolume(volume: number): string {
  return VOLUME_FORMAT.format(volume);
}

/** Affiche les `count` dernières bougies (zoom de départ et bouton « Ajuster »). */
function showLatest(chart: IChartApi, total: number, count: number) {
  chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, total - count), to: total });
}

function zoom(chart: IChartApi, factor: number) {
  const range = chart.timeScale().getVisibleLogicalRange();
  if (range === null) {
    return;
  }
  const width = Math.max(MIN_VISIBLE_BARS, (range.to - range.from) * factor);
  chart.timeScale().setVisibleLogicalRange({ from: range.to - width, to: range.to });
}

/**
 * Graphique des prix (UI-07) : chandeliers ou ligne, volumes dans un panneau séparé, zoom à la
 * souris, au doigt ou avec les boutons (clavier). Couleurs lues dans les tokens : le graphique
 * suit le thème, même changé pendant l'affichage.
 */
export function PriceChart(props: PriceChartProps) {
  const { bars, chartType, timeframe, tickSize, timezone, visibleBars, description } = props;
  const indicators = props.indicators ?? NO_INDICATORS;
  const markers = props.markers ?? NO_MARKERS;
  const orderLines = props.orderLines ?? NO_ORDER_LINES;
  const isPickable = props.onPricePick !== undefined;
  const layout = indicatorLayout(indicators);
  const height =
    (props.priceHeight ?? CHART_HEIGHT) + ownPaneCount(indicators) * INDICATOR_PANE_HEIGHT;
  const containerRef = useRef<HTMLDivElement>(null);
  const partsRef = useRef<ChartParts | null>(null);
  const drawnRef = useRef<ChartBar[]>([]);
  const colorsRef = useRef<ChartColors | null>(null);
  // Toujours la dernière fonction reçue, sans recréer le graphique quand elle change
  const notifyVisibleRange = useEffectEvent((range: VisibleRange) => {
    props.onVisibleRangeChange?.(range);
  });
  const pickPrice = useEffectEvent((parts: ChartParts, event: MouseEventParams) => {
    if (event.point === undefined || (event.paneIndex ?? 0) !== 0) {
      return;
    }
    const price = parts.price.coordinateToPrice(event.point.y);
    const picked = price === null ? null : priceAtTick(price, tickSize);
    if (picked !== null) {
      props.onPricePick?.(picked);
    }
  });
  // Indicateurs reçus au moment où le graphique est (re)créé : seule leur forme le recrée
  const currentIndicators = useEffectEvent(() => indicators);
  const currentMarkers = useEffectEvent(() => markers);
  const hasVolume = bars.some((bar) => bar.volume > 0);

  // Le graphique est recréé quand sa forme change ; les données suivent dans l'effet suivant.
  useEffect(() => {
    const container = containerRef.current;
    if (container === null) {
      return;
    }
    const colors = readChartColors();
    colorsRef.current = colors;
    const parts = buildChart(
      container,
      { chartType, timeframe, tickSize, timezone, hasVolume },
      currentIndicators(),
      colors,
    );
    partsRef.current = parts;
    drawnRef.current = [];
    const themeObserver = new MutationObserver(() => {
      const next = readChartColors();
      colorsRef.current = next;
      parts.chart.applyOptions(layoutColors(next));
      parts.price.applyOptions(seriesColors(chartType, next));
      parts.volume?.setData(drawnRef.current.map((bar) => volumeData(bar, next)));
      setIndicatorData(parts.indicators, currentIndicators(), next);
      drawMarkers(parts, currentMarkers(), next);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    const reportVisibleRange = (range: { from: number; to: number } | null) => {
      const total = drawnRef.current.length;
      if (range === null || total === 0) {
        return;
      }
      const first = Math.min(total - 1, Math.max(0, Math.ceil(range.from)));
      const last = Math.min(total - 1, Math.max(first, Math.floor(range.to)));
      notifyVisibleRange({ first, last });
    };
    parts.chart.timeScale().subscribeVisibleLogicalRangeChange(reportVisibleRange);
    const onClick = (event: MouseEventParams) => {
      pickPrice(parts, event);
    };
    parts.chart.subscribeClick(onClick);
    return () => {
      parts.chart.unsubscribeClick(onClick);
      parts.chart.timeScale().unsubscribeVisibleLogicalRangeChange(reportVisibleRange);
      themeObserver.disconnect();
      parts.chart.remove();
      partsRef.current = null;
    };
  }, [chartType, timeframe, tickSize, timezone, hasVolume, layout]);

  // Après une recréation, drawnRef est vide : tout est redessiné. Sinon, seule la dernière
  // bougie change en direct (update), sans redessiner l'historique.
  useEffect(() => {
    const parts = partsRef.current;
    const colors = colorsRef.current;
    if (parts === null || colors === null) {
      return;
    }
    const changed = liveChange(drawnRef.current, bars);
    if (changed !== null) {
      parts.price.update(priceData(changed, chartType));
      parts.volume?.update(volumeData(changed, colors));
    } else {
      parts.price.setData(bars.map((bar) => priceData(bar, chartType)));
      parts.volume?.setData(bars.map((bar) => volumeData(bar, colors)));
      showLatest(parts.chart, bars.length, visibleBars);
    }
    drawnRef.current = bars;
  }, [bars, chartType, timeframe, tickSize, timezone, hasVolume, layout, visibleBars]);

  // Courbes des indicateurs, relues avec les bougies (ou recréées avec le graphique)
  useEffect(() => {
    const parts = partsRef.current;
    const colors = colorsRef.current;
    if (parts !== null && colors !== null) {
      setIndicatorData(parts.indicators, indicators, colors);
    }
  }, [indicators, chartType, timeframe, tickSize, timezone, hasVolume, layout]);

  // Repères, reposés avec les bougies : un repère doit tomber sur une bougie déjà dessinée
  useEffect(() => {
    const parts = partsRef.current;
    const colors = colorsRef.current;
    if (parts !== null && colors !== null) {
      drawMarkers(parts, markers, colors);
    }
  }, [markers, bars, chartType, timeframe, tickSize, timezone, hasVolume, layout]);

  // Ordres en attente (EXT-244), retirés puis retracés quand ils changent ou que le graphique renaît
  useEffect(() => {
    const parts = partsRef.current;
    const colors = colorsRef.current;
    if (parts === null || colors === null) {
      return undefined;
    }
    const drawn = drawOrderLines(parts.price, orderLines, colors);
    return () => {
      // Graphique détruit entre-temps : ses lignes sont parties avec lui
      if (partsRef.current === parts) {
        for (const line of drawn) {
          parts.price.removePriceLine(line);
        }
      }
    };
  }, [orderLines, chartType, timeframe, tickSize, timezone, hasVolume, layout]);

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="sr-only">{description}</figcaption>
      <div className="flex flex-wrap justify-end gap-1" role="group" aria-label="Zoom">
        <Button
          variant="ghost"
          size="sm"
          aria-label="Zoom avant"
          onClick={() => {
            if (partsRef.current !== null) zoom(partsRef.current.chart, 1 / ZOOM_FACTOR);
          }}
        >
          <ZoomIn size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label="Zoom arrière"
          onClick={() => {
            if (partsRef.current !== null) zoom(partsRef.current.chart, ZOOM_FACTOR);
          }}
        >
          <ZoomOut size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            if (partsRef.current !== null) {
              showLatest(partsRef.current.chart, drawnRef.current.length, visibleBars);
            }
          }}
        >
          <Maximize2 size={16} aria-hidden="true" />
          Ajuster
        </Button>
      </div>
      {/* Le graphique se dessine de gauche à droite à son apparition (docs/02 §8 bis) */}
      <ChartReveal>
        <div
          ref={containerRef}
          className={isPickable ? "min-w-0 cursor-crosshair" : "min-w-0"}
          style={{ height }}
        />
      </ChartReveal>
    </figure>
  );
}
