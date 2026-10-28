import { describe, expect, it } from "vitest";

import type { IndicatorsResponse } from "@/shared/lib/api/generated/market-engine";

import { indicatorLayout, ownPaneCount } from "./chart-indicators";
import { formatIndicatorValue, latestValue, rsiReading, toChartIndicators } from "./indicator-data";

const RESPONSE: IndicatorsResponse = {
  symbol: "KO",
  timeframe: "D1",
  indicators: [
    {
      spec: "SMA:20",
      kind: "SMA",
      pane: "PRICE",
      lines: [
        { key: "sma", label: "SMA 20", points: [{ time: "2026-10-26T00:00:00Z", value: 91.05 }] },
      ],
    },
    {
      spec: "MACD:12:26:9",
      kind: "MACD",
      pane: "OWN",
      lines: [
        { key: "macd", label: "MACD", points: [{ time: "2026-10-26T00:00:00Z", value: 0.35 }] },
        { key: "signal", label: "Signal 9", points: [] },
        { key: "histogram", label: "Histogramme", points: [] },
      ],
    },
  ],
};

describe("toChartIndicators", () => {
  it("garde l'ordre, donne une couleur à chaque indicateur et un rôle à chaque courbe", () => {
    const indicators = toChartIndicators(RESPONSE);

    expect(indicators.map((item) => [item.spec, item.colorSlot])).toEqual([
      ["SMA:20", 0],
      ["MACD:12:26:9", 1],
    ]);
    expect(indicators[1]?.lines.map((line) => line.tone)).toEqual([
      "main",
      "secondary",
      "histogram",
    ]);
    expect(indicators[0]?.lines[0]?.points).toEqual([
      { time: Date.UTC(2026, 9, 26) / 1_000, value: 91.05 },
    ]);
    const [sma] = indicators;
    expect(sma === undefined ? null : latestValue(sma)).toBe(91.05);
  });

  it("décrit la forme des panneaux : un panneau à part par oscillateur", () => {
    const indicators = toChartIndicators(RESPONSE);

    expect(ownPaneCount(indicators)).toBe(1);
    expect(indicatorLayout(indicators)).toBe("SMA:20=sma|MACD:12:26:9=macd+signal+histogram");
  });
});

describe("lecture des valeurs", () => {
  it("lit le RSI selon les seuils de Wilder", () => {
    expect(rsiReading(72.3)).toBe("surachat");
    expect(rsiReading(25)).toBe("survente");
    expect(rsiReading(50)).toBe("zone neutre");
  });

  it("écrit le RSI avec une décimale et les autres dans l'unité du prix", () => {
    expect(formatIndicatorValue("RSI", 72.345, "0.01")).toBe("72,3");
    expect(formatIndicatorValue("ATR", 0.001234, "0.00001")).toBe("0,00123");
  });

  it("donne la moyenne des bandes de Bollinger, pas une bande", () => {
    const [bands] = toChartIndicators({
      symbol: "KO",
      timeframe: "D1",
      indicators: [
        {
          spec: "BOLLINGER:20:2",
          kind: "BOLLINGER",
          pane: "PRICE",
          lines: ["upper", "middle", "lower"].map((key, index) => ({
            key,
            label: key,
            points: [{ time: "2026-10-26T00:00:00Z", value: 198.64 - index * 11.11 }],
          })),
        },
      ],
    });

    expect(bands === undefined ? null : latestValue(bands)).toBeCloseTo(187.53);
  });
});
