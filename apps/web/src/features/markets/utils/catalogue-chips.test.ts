import { describe, expect, it } from "vitest";

import { fakeMarket } from "@/test/fake-market";

import { activeFilters } from "./catalogue-chips";
import { EMPTY_CATALOGUE_QUERY } from "./catalogue-query";

describe("pastilles des filtres actifs de l'écran Marchés (ADR-022 D10)", () => {
  const MARKETS = new Map([["LSE", fakeMarket({ code: "LSE", name: "London Stock Exchange" })]]);

  it("nomme chaque filtre choisi, dans l'ordre de la barre", () => {
    const query = {
      ...EMPTY_CATALOGUE_QUERY,
      text: " barclays ",
      assetClass: "EQUITY" as const,
      marketCode: "LSE",
      sector: "FINANCIALS" as const,
      currency: "GBP",
      isTradableNow: true,
      dayMove: "DOWN" as const,
      priceNature: "DELAYED" as const,
    };

    expect(activeFilters(query, MARKETS).map((filter) => filter.label)).toEqual([
      "« barclays »",
      "Actions",
      "London Stock Exchange",
      "Finance",
      "En GBP",
      "Ouvert maintenant",
      "En baisse",
      "Valeur différée",
    ]);
  });

  it("retire un seul filtre et garde les autres", () => {
    const query = { ...EMPTY_CATALOGUE_QUERY, marketCode: "XPAR", dayMove: "UP" as const };

    const [place, move] = activeFilters(query, MARKETS);

    // Une place inconnue garde son code
    expect(place?.label).toBe("XPAR");
    expect(place?.without).toEqual({ ...EMPTY_CATALOGUE_QUERY, dayMove: "UP" });
    expect(move?.without).toEqual({ ...EMPTY_CATALOGUE_QUERY, marketCode: "XPAR" });
    expect(activeFilters(EMPTY_CATALOGUE_QUERY, MARKETS)).toEqual([]);
  });
});
