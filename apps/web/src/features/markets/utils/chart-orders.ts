import { type IPriceLine, type ISeriesApi, LineStyle } from "lightweight-charts";

import { decimalsOfStep } from "@/shared/i18n/decimal-input";

import type { ChartColors } from "./chart-theme";

/** Un ordre en attente, tracé à son cours sur le graphique (EXT-244). */
export interface ChartOrderLine {
  id: string;
  price: string;
  title: string;
  side: "BUY" | "SELL";
}

type PriceSeries = ISeriesApi<"Candlestick"> | ISeriesApi<"Line">;

/** Le cours lu sous le clic, ramené au pas de cotation : « 90.35 ». Null hors des prix positifs. */
export function priceAtTick(price: number, tickSize: string): string | null {
  const tick = Number(tickSize);
  const rounded = Math.round(price / tick) * tick;
  return rounded > 0 ? rounded.toFixed(decimalsOfStep(tickSize)) : null;
}

/** Trace les ordres en attente ; le sens se lit au titre et au trait, pas à la seule couleur. */
export function drawOrderLines(
  series: PriceSeries,
  lines: ChartOrderLine[],
  colors: ChartColors,
): IPriceLine[] {
  return lines.map((line) =>
    series.createPriceLine({
      price: Number(line.price),
      color: line.side === "BUY" ? colors.gain : colors.loss,
      lineWidth: 1,
      lineStyle: line.side === "BUY" ? LineStyle.Dashed : LineStyle.Dotted,
      axisLabelVisible: true,
      title: line.title,
    }),
  );
}
