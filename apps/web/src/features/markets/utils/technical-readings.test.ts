import { describe, expect, it } from "vitest";

import type {
  IndicatorKind,
  IndicatorPane,
  IndicatorsResponse,
} from "@/shared/lib/api/generated/market-engine";

import { TECHNICAL_SPECS, technicalReadings } from "./technical-readings";

type Lines = Record<string, Record<string, number>>;

function responseOf(lines: Lines): IndicatorsResponse {
  return {
    symbol: "KO",
    timeframe: "D1",
    indicators: Object.entries(lines).map(([spec, values]) => ({
      spec,
      kind: spec.split(":")[0] as IndicatorKind,
      pane: "OWN" as IndicatorPane,
      lines: Object.entries(values).map(([key, value]) => ({
        key,
        label: key,
        points: [
          { time: "2026-11-05T00:00:00Z", value: 0 },
          { time: "2026-11-06T00:00:00Z", value },
        ],
      })),
    })),
  };
}

function readingOf(lines: Lines, spec: string) {
  return technicalReadings(responseOf(lines)).find((item) => item.spec === spec);
}

describe("lecture des indicateurs (EXT-23)", () => {
  it("demande les six indicateurs de l'onglet", () => {
    expect(TECHNICAL_SPECS).toHaveLength(6);
  });

  it.each([
    [75, "zone dite de surachat"],
    [70, "zone dite de surachat"],
    [50, "zone neutre"],
    [30, "zone dite de survente"],
  ])("lit un RSI de %d", (value, expected) => {
    expect(readingOf({ "RSI:14": { rsi: value } }, "RSI:14")?.reading).toContain(expected);
  });

  it("compare les moyennes de 20 et 50 séances, sur leur dernière valeur", () => {
    const lines = { "SMA:20": { sma: 105 }, "SMA:50": { sma: 100 } };
    expect(readingOf(lines, "SMA")?.values).toEqual([
      { label: "20 séances", value: 105 },
      { label: "50 séances", value: 100 },
    ]);
    expect(readingOf(lines, "SMA")?.reading).toContain("au-dessus");
  });

  it("dit le sens de l'élan du MACD", () => {
    const up = { "MACD:12:26:9": { macd: 1, signal: 0.5 } };
    const down = { "MACD:12:26:9": { macd: 0.2, signal: 0.5 } };
    expect(readingOf(up, "MACD")?.reading).toContain("haussier");
    expect(readingOf(down, "MACD")?.reading).toContain("baissier");
  });

  it("ne dit rien d'un indicateur sans valeur", () => {
    expect(technicalReadings(responseOf({}))).toEqual([]);
  });
});
