import { describe, expect, it } from "vitest";

import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";

import { rankInstruments } from "./search";

function instrument(symbol: string, name: string, isFeatured = false): InstrumentSummary {
  return {
    symbol,
    name,
    assetClass: "EQUITY",
    marketCode: "NYSE",
    currency: "USD",
    tickSize: "0.01",
    lotSize: "1",
    isTradable: true,
    quoteProvider: null,
    quoteDelayMinutes: null,
    sector: null,
    sectorLabel: null,
    isFeatured,
  };
}

const CATALOGUE = [
  instrument("AIRB", "Airbnb"),
  instrument("AIR", "Airbus", true),
  instrument("AIRP", "Air Products and Chemicals"),
  instrument("HAIR", "Hair Group"),
  instrument("GLE", "Société Générale"),
  instrument("KO", "Coca-Cola", true),
];

describe("recherche classée du catalogue (Ctrl+K, ADR-016)", () => {
  it("met le symbole exact d'abord, puis le début du symbole, puis le reste", () => {
    expect(rankInstruments(CATALOGUE, "air").map((item) => item.symbol)).toEqual([
      "AIR",
      "AIRB",
      "AIRP",
      "HAIR",
    ]);
  });

  it("trouve un mot du nom sans accents ni majuscules", () => {
    expect(rankInstruments(CATALOGUE, "generale").map((item) => item.symbol)).toEqual(["GLE"]);
    expect(rankInstruments(CATALOGUE, "COLA").map((item) => item.symbol)).toEqual(["KO"]);
  });

  it("limite le nombre de résultats et montre le catalogue d'origine sans texte", () => {
    expect(rankInstruments(CATALOGUE, "a", 2)).toHaveLength(2);
    expect(rankInstruments(CATALOGUE, "  ").map((item) => item.symbol)).toEqual(["AIR", "KO"]);
    expect(rankInstruments(CATALOGUE, "zzz")).toEqual([]);
  });
});
