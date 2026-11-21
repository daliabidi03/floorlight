import { describe, expect, it } from "vitest";

import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";

import { focusChoicesOf } from "./focus-choices";

function instrument(
  symbol: string,
  assetClass: InstrumentSummary["assetClass"],
  isFeatured = false,
): InstrumentSummary {
  return {
    symbol,
    name: symbol,
    assetClass,
    marketCode: "XNYS",
    currency: "USD",
    tickSize: "0.01",
    lotSize: "1",
    isTradable: assetClass !== "INDEX",
    quoteProvider: null,
    quoteDelayMinutes: null,
    sector: null,
    sectorLabel: null,
    isFeatured,
  };
}

const CATALOGUE = [
  instrument("KO", "EQUITY"),
  instrument("SPX", "INDEX", true),
  instrument("NDX", "INDEX"),
  instrument("CAC", "INDEX", true),
];

describe("focusChoicesOf (EXT-226)", () => {
  it("propose mes instruments suivis puis les indices du catalogue d'origine, chacun une fois", () => {
    expect(focusChoicesOf(CATALOGUE, ["KO", "CAC", "RETIRE"]).map((item) => item.symbol)).toEqual([
      "KO",
      "CAC",
      "SPX",
    ]);
  });

  it("sans indice du catalogue d'origine, propose tous les indices", () => {
    const catalogue = [instrument("NDX", "INDEX"), instrument("DAX", "INDEX")];
    expect(focusChoicesOf(catalogue, []).map((item) => item.symbol)).toEqual(["NDX", "DAX"]);
  });
});
