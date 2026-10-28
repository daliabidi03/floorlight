import {
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  LineSeries,
  LineStyle,
  type UTCTimestamp,
} from "lightweight-charts";

import { formatNumber } from "@/shared/i18n/format";

import { minimumMove, priceFormatter } from "./chart-format";
import { type ChartColors, withOpacity } from "./chart-theme";
import {
  type ChartIndicator,
  type ChartIndicatorLine,
  RSI_OVERBOUGHT,
  RSI_OVERSOLD,
} from "./indicator-data";

/** Hauteur ajoutée au graphique pour chaque panneau d'indicateur à part (RSI, MACD, ATR). */
export const INDICATOR_PANE_HEIGHT = 120;
// Part d'un panneau d'indicateur face à celui des prix (1) : la hauteur ajoutée lui revient
const INDICATOR_STRETCH_FACTOR = 0.5;
const HISTOGRAM_OPACITY = 0.6;
const SECONDARY_COLOR_OFFSET = 3;
const RSI_DECIMALS = 1;

type IndicatorSeries = ISeriesApi<"Line"> | ISeriesApi<"Histogram">;

export interface DrawnIndicatorLine {
  series: IndicatorSeries;
  indicator: ChartIndicator;
  line: ChartIndicatorLine;
}

/** Forme des indicateurs (lesquels, quelles courbes) : la changer recrée le graphique. */
export function indicatorLayout(indicators: ChartIndicator[]): string {
  return indicators
    .map((indicator) => `${indicator.spec}=${indicator.lines.map((line) => line.key).join("+")}`)
    .join("|");
}

export function ownPaneCount(indicators: ChartIndicator[]): number {
  return indicators.filter((indicator) => indicator.pane === "OWN").length;
}

function lineColor(indicator: ChartIndicator, line: ChartIndicatorLine, colors: ChartColors) {
  const offset = line.tone === "secondary" ? SECONDARY_COLOR_OFFSET : 0;
  const palette = colors.palette.length > 0 ? colors.palette : [colors.line];
  return palette[(indicator.colorSlot + offset) % palette.length] ?? colors.line;
}

function valueFormat(indicator: ChartIndicator, tickSize: string) {
  return indicator.kind === "RSI"
    ? {
        type: "custom" as const,
        minMove: 0.1,
        formatter: (value: number) => formatNumber(value, RSI_DECIMALS),
      }
    : {
        type: "custom" as const,
        minMove: minimumMove(tickSize),
        formatter: priceFormatter(tickSize),
      };
}

/**
 * Séries des indicateurs : sur les prix (panneau 0) ou chacun dans son panneau, à partir de
 * `firstOwnPane`. Le RSI porte ses seuils de 30 et 70.
 */
export function addIndicatorSeries(
  chart: IChartApi,
  indicators: ChartIndicator[],
  firstOwnPane: number,
  colors: ChartColors,
  tickSize: string,
): DrawnIndicatorLine[] {
  const drawn: DrawnIndicatorLine[] = [];
  let nextOwnPane = firstOwnPane;
  for (const indicator of indicators) {
    const pane = indicator.pane === "PRICE" ? 0 : nextOwnPane++;
    for (const line of indicator.lines) {
      const priceFormat = valueFormat(indicator, tickSize);
      const series: IndicatorSeries =
        line.tone === "histogram"
          ? chart.addSeries(HistogramSeries, { priceFormat, priceLineVisible: false }, pane)
          : chart.addSeries(
              LineSeries,
              {
                color: lineColor(indicator, line, colors),
                lineWidth: 2,
                lineStyle: line.key === "middle" ? LineStyle.Dashed : LineStyle.Solid,
                priceFormat,
                priceLineVisible: false,
                crosshairMarkerVisible: false,
              },
              pane,
            );
      if (indicator.kind === "RSI") {
        series.createPriceLine({
          price: RSI_OVERBOUGHT,
          color: colors.loss,
          lineStyle: LineStyle.Dotted,
        });
        series.createPriceLine({
          price: RSI_OVERSOLD,
          color: colors.gain,
          lineStyle: LineStyle.Dotted,
        });
      }
      drawn.push({ series, indicator, line });
    }
    if (indicator.pane === "OWN") {
      chart.panes()[pane]?.setStretchFactor(INDICATOR_STRETCH_FACTOR);
    }
  }
  return drawn;
}

/** Données des courbes, à partir des indicateurs reçus (même forme que lors de la création). */
export function setIndicatorData(
  drawn: DrawnIndicatorLine[],
  indicators: ChartIndicator[],
  colors: ChartColors,
): void {
  for (const { series, indicator, line } of drawn) {
    const current = indicators
      .find((item) => item.spec === indicator.spec)
      ?.lines.find((item) => item.key === line.key);
    if (current === undefined) {
      continue;
    }
    if (current.tone === "histogram") {
      series.setData(
        current.points.map((point) => ({
          time: point.time as UTCTimestamp,
          value: point.value,
          color: withOpacity(point.value >= 0 ? colors.gain : colors.loss, HISTOGRAM_OPACITY),
        })),
      );
    } else {
      series.applyOptions({ color: lineColor(indicator, current, colors) });
      series.setData(
        current.points.map((point) => ({ time: point.time as UTCTimestamp, value: point.value })),
      );
    }
  }
}
