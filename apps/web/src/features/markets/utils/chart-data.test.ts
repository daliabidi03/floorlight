import { describe, expect, it } from "vitest";

import type { CandleResponse } from "@/shared/lib/api/generated/market-engine";
import { fakeQuote } from "@/test/fake-market";

import {
  periodFiguresOf,
  type ChartBar,
  chartTakeaway,
  dataKindsOf,
  formatBarTime,
  liveChange,
  toChartBars,
  withQuote,
} from "./chart-data";

// Mardi 27/10/2026 14:00:00 UTC
/** Intl fr-FR sépare par des espaces insécables : on les compare à des espaces simples. */
function normalizeSpaces(text: string): string {
  return text.replace(/[\u00a0\u202f]/g, " ");
}
const T_1400 = Date.UTC(2026, 9, 27, 14) / 1_000;

function bar(
  time: number,
  open: number,
  close: number,
  overrides: Partial<ChartBar> = {},
): ChartBar {
  return {
    time,
    open,
    high: Math.max(open, close),
    low: Math.min(open, close),
    close,
    volume: 10,
    source: "SIMULATED",
    ...overrides,
  };
}

describe("toChartBars", () => {
  it("convertit l'heure en secondes UTC et les prix exacts en nombres pour le dessin", () => {
    const candle: CandleResponse = {
      time: "2026-10-27T14:00:00Z",
      open: "91.2",
      high: "91.6",
      low: "91.1",
      close: "91.55",
      volume: 40,
      source: "SIMULATED",
    };

    expect(toChartBars([candle])).toEqual([
      {
        time: T_1400,
        open: 91.2,
        high: 91.6,
        low: 91.1,
        close: 91.55,
        volume: 40,
        source: "SIMULATED",
      },
    ]);
  });
});

describe("withQuote", () => {
  const bars = [bar(T_1400 - 60, 91.0, 91.2), bar(T_1400, 91.2, 91.3)];

  it("met à jour la bougie de la minute en cours", () => {
    const quote = fakeQuote({ price: "91.70", generatedAt: "2026-10-27T14:00:42Z" });

    const updated = withQuote(bars, quote, "M1", 5);

    expect(updated).toHaveLength(2);
    expect(updated[1]).toEqual({ ...bar(T_1400, 91.2, 91.7), volume: 15 });
    expect(updated[0]).toBe(bars[0]); // l'historique n'est pas recopié
  });

  it("ouvre une nouvelle bougie au changement de période, alignée sur l'heure UTC", () => {
    const quote = fakeQuote({ price: "91.25", generatedAt: "2026-10-27T14:07:13Z" });

    const updated = withQuote(bars, quote, "M5", 3);

    // 14:07:13 tombe dans la bougie de 5 minutes de 14:05
    expect(updated.at(-1)).toEqual({ ...bar(T_1400 + 300, 91.25, 91.25), volume: 3 });
  });

  it("date la bougie à l'instant du prix sur sa place : un prix rejoué prolonge le passé", () => {
    // Rejeu : bougies du lundi 26/10 ; cotation publiée le 28/10, au prix de 16:45:30 rejoué
    const T_REPLAYED = Date.UTC(2026, 9, 26, 16, 45) / 1_000;
    const replayed = [bar(T_REPLAYED, 91.0, 91.1, { source: "HISTORICAL_REPLAY" })];
    const quote = fakeQuote({
      price: "91.15",
      generatedAt: "2026-10-28T10:00:00Z",
      quotedAt: "2026-10-26T16:45:30Z",
      source: "HISTORICAL_REPLAY",
    });

    const updated = withQuote(replayed, quote, "M1", 0);

    expect(updated).toEqual([
      { ...bar(T_REPLAYED, 91.0, 91.15, { source: "HISTORICAL_REPLAY" }), volume: 10 },
    ]);
  });

  it("ne mêle jamais deux sources : un prix simulé de repli ne prolonge pas des bougies réelles", () => {
    const real = [bar(T_1400, 91.2, 91.3, { source: "REAL_DELAYED" })];
    const fallback = fakeQuote({ price: "91.40", generatedAt: "2026-10-27T14:00:42Z" });

    expect(withQuote(real, fallback, "M1", 1)).toBe(real);
  });

  it("ignore une cotation plus ancienne que la dernière bougie, et les unités journalières", () => {
    const old = fakeQuote({ price: "50", generatedAt: "2026-10-27T13:00:00Z" });

    expect(withQuote(bars, old, "M1", 1)).toBe(bars);
    expect(withQuote(bars, fakeQuote({ generatedAt: "2026-10-27T14:00:42Z" }), "D1", 1)).toBe(bars);
  });
});

describe("liveChange", () => {
  const history = [bar(T_1400 - 60, 91, 91.2), bar(T_1400, 91.2, 91.3)];

  it("rend la dernière bougie quand seule elle change ou s'ajoute", () => {
    const updated = withQuote(history, fakeQuote({ generatedAt: "2026-10-27T14:00:30Z" }), "M1", 1);
    const appended = withQuote(
      history,
      fakeQuote({ generatedAt: "2026-10-27T14:01:30Z" }),
      "M1",
      1,
    );

    expect(liveChange(history, updated)).toBe(updated[1]);
    expect(liveChange(history, appended)).toBe(appended[2]);
  });

  it("demande un nouveau dessin si l'historique a changé", () => {
    expect(liveChange(history, toChartBars([]))).toBeNull();
    expect(liveChange([], history)).toBeNull();
    expect(liveChange(history, [bar(T_1400, 1, 2)])).toBeNull();
  });
});

describe("chartTakeaway", () => {
  it("résume la variation de la période, avec le plus haut et le plus bas", () => {
    const daily = [
      bar(Date.UTC(2026, 9, 23) / 1_000, 170.2, 175.0, { high: 176.1 }),
      bar(Date.UTC(2026, 9, 26) / 1_000, 175.0, 172.0, { low: 168.4 }),
      bar(Date.UTC(2026, 9, 27) / 1_000, 172.0, 191.3),
    ];

    // 191,30 / 170,20 - 1 = +12,397 % → « +12,40 % »
    expect(normalizeSpaces(chartTakeaway(daily, "D1", "Africa/Tunis", "0.01", "EUR"))).toBe(
      "le cours a progressé de +12,40 %, de 170,20 à 191,30 EUR ; du 23/10/2026 au 27/10/2026, " +
        "plus haut 191,30, plus bas 168,40.",
    );
  });

  it("dit aussi une baisse, et date les bougies intrajournalières dans le fuseau choisi", () => {
    const minutes = [bar(T_1400, 1.113, 1.1125), bar(T_1400 + 60, 1.1125, 1.11274)];

    // 1,11274 / 1,113 - 1 = -0,0234 % → « -0,02 % » ; 14:00 UTC = 15:00 à Tunis
    expect(normalizeSpaces(chartTakeaway(minutes, "M1", "Africa/Tunis", "0.00001", "USD"))).toBe(
      "le cours a reculé de -0,02 %, de 1,11300 à 1,11274 USD ; " +
        "du 27/10/2026 15:00 au 27/10/2026 15:01, plus haut 1,11300, plus bas 1,11250.",
    );
  });

  it("ne dit rien sans bougie", () => {
    expect(chartTakeaway([], "D1", "UTC", "0.01", "USD")).toBe("");
  });
});

describe("formatBarTime", () => {
  it("une bougie journalière reste ce jour-là, quel que soit le fuseau", () => {
    expect(formatBarTime(Date.UTC(2026, 9, 27) / 1_000, "D1", "America/New_York")).toBe(
      "27/10/2026",
    );
  });
});

describe("dataKindsOf", () => {
  it("donne un badge par nature de données, sans doublon", () => {
    expect(
      dataKindsOf([
        "SYNTHETIC",
        "SIMULATED",
        "YAHOO_FINANCE",
        "US_TREASURY",
        "COMPUTED_FROM_CURVE",
      ]),
    ).toEqual(["synthetic", "simulated", "historical", "computed"]);
    expect(dataKindsOf(["HISTORICAL_REPLAY", "REAL_DELAYED", "INCONNUE"])).toEqual([
      "replay",
      "real-delayed",
    ]);
  });
});

describe("periodFiguresOf (F-ANA-12, EXT-226)", () => {
  it("donne l'ouverture, la clôture, les extrêmes et la variation simple de la période", () => {
    const bar = (open: number, high: number, low: number, close: number) => ({
      time: 0,
      open,
      high,
      low,
      close,
      volume: 0,
      source: "SIMULATED",
    });
    // Ouverture 100, clôture 110 : 110 / 100 − 1 = +10 % ; plus haut 115, plus bas 95
    const figures = periodFiguresOf([bar(100, 105, 95, 102), bar(102, 115, 101, 110)]);
    expect(figures).toMatchObject({ firstOpen: 100, lastClose: 110, highest: 115, lowest: 95 });
    expect(figures?.simpleReturn).toBeCloseTo(0.1, 12);
    expect(periodFiguresOf([])).toBeNull();
  });
});
