import { describe, expect, it } from "vitest";

import type { FundamentalsResponse } from "@/shared/lib/api/generated/market-engine";
import type { InstrumentSentimentResponse } from "@/shared/lib/api/generated/ai-service";

import { fundamentalsPreviewOf, sentimentPreviewOf, technicalPreviewOf } from "./overview-previews";

function fundamentals(overrides: Partial<FundamentalsResponse>): FundamentalsResponse {
  return {
    symbol: "X",
    assetClass: "INDEX",
    equity: null,
    currencyPair: null,
    bond: null,
    commodity: null,
    sources: [],
    accountsUnavailableReason: null,
    ...overrides,
  };
}

describe("aperçus des onglets de la fiche (EXT-230)", () => {
  it("lit les indicateurs tels quels, trois au plus", () => {
    const preview = technicalPreviewOf([
      {
        spec: "RSI:14",
        label: "RSI 14",
        code: "rsi",
        values: [{ label: "RSI", value: 56.24 }],
        reading: null,
      },
      {
        spec: "SMA",
        label: "Moyennes 20 / 50",
        code: "sma",
        values: [
          { label: "20", value: 96.1 },
          { label: "50", value: 94.3 },
        ],
        reading: null,
      },
    ]);
    expect(preview.figures).toEqual([
      { label: "RSI 14", value: "56,24" },
      { label: "Moyennes 20 / 50", value: "96,10 / 94,30" },
    ]);
    expect(technicalPreviewOf([]).problem).toMatch(/Pas encore assez de séances/);
  });

  it("dit pourquoi il n'y a pas de fondamentaux, sans rien calculer", () => {
    expect(
      fundamentalsPreviewOf(fundamentals({ accountsUnavailableReason: "Pas de comptes publiés." })),
    ).toEqual({
      figures: [],
      problem: "Pas de comptes publiés.",
    });
    const pair = fundamentalsPreviewOf(
      fundamentals({
        assetClass: "FOREX",
        currencyPair: {
          policyRateDifferential: 0.015,
          inflationDifferential: null,
        } as FundamentalsResponse["currencyPair"],
      }),
    );
    // Écart de 0,015 = +1,50 point ; un écart inconnu reste « — »
    expect(pair.figures.map((figure) => figure.value)).toEqual(["+1,50 pts", "—"]);
  });

  it("donne le score du dernier jour et sa moyenne sur 7 jours", () => {
    const sentiment = {
      days: [
        {
          day: "2026-11-20",
          score: 0.1,
          rollingScore: 0.05,
          articles: 2,
          positive: 1,
          neutral: 1,
          negative: 0,
        },
        {
          day: "2026-11-21",
          score: -0.25,
          rollingScore: 0.12,
          articles: 4,
          positive: 1,
          neutral: 1,
          negative: 2,
        },
      ],
    } as InstrumentSentimentResponse;
    expect(sentimentPreviewOf(sentiment).figures).toEqual([
      { label: "Score du jour", value: "-0,25" },
      { label: "Moyenne sur 7 jours", value: "+0,12" },
      { label: "Titres du jour", value: "4" },
    ]);
    expect(
      sentimentPreviewOf({ days: [] } as unknown as InstrumentSentimentResponse).problem,
    ).toMatch(/Aucun titre analysé/);
  });
});
