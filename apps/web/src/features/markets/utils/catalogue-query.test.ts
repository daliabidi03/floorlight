import { describe, expect, it } from "vitest";

import {
  catalogueQueryOf,
  EMPTY_CATALOGUE_QUERY,
  hasFilters,
  pageParamsOf,
  searchParamsOf,
} from "./catalogue-query";

describe("filtres de l'écran Marchés dans l'adresse (ADR-016 D9)", () => {
  it("lit les filtres de l'adresse et ignore une valeur mal formée", () => {
    const query = catalogueQueryOf(
      new URLSearchParams("classe=EQUITY&place=LSE&secteur=LUXE&devise=gbp&q=barclays"),
    );

    expect(query).toEqual({
      assetClass: "EQUITY",
      marketCode: "LSE",
      sector: null,
      currency: null,
      text: "barclays",
    });
  });

  it("n'écrit que les filtres choisis, et les envoie au serveur sous ses propres noms", () => {
    const query = { ...EMPTY_CATALOGUE_QUERY, sector: "FINANCIALS" as const, text: "  bnp " };

    expect(searchParamsOf(query).toString()).toBe("secteur=FINANCIALS&q=++bnp+");
    expect(pageParamsOf(query)).toEqual({ sector: "FINANCIALS", query: "bnp" });
    expect(hasFilters(query)).toBe(true);
    expect(hasFilters(EMPTY_CATALOGUE_QUERY)).toBe(false);
  });
});
