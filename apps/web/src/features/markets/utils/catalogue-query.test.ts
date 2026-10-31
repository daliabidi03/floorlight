import { describe, expect, it } from "vitest";

import {
  catalogueQueryOf,
  EMPTY_CATALOGUE_QUERY,
  hasFilters,
  pageParamsOf,
  searchParamsOf,
} from "./catalogue-query";

describe("filtres de l'écran Marchés dans l'adresse (ADR-016 D9, ADR-022 D10)", () => {
  it("lit les filtres de l'adresse et ignore une valeur mal formée", () => {
    const query = catalogueQueryOf(
      new URLSearchParams("classe=EQUITY&place=LSE&secteur=LUXE&devise=gbp&q=barclays"),
    );

    expect(query).toEqual({
      assetClass: "EQUITY",
      marketCode: "LSE",
      sector: null,
      currency: null,
      isTradableNow: false,
      dayMove: null,
      text: "barclays",
    });
  });

  it("lit et écrit « ouvert maintenant » et le sens du jour en mots de l'adresse", () => {
    const query = catalogueQueryOf(new URLSearchParams("ouvert=1&variation=baisse"));

    expect(query).toEqual({ ...EMPTY_CATALOGUE_QUERY, isTradableNow: true, dayMove: "DOWN" });
    expect(searchParamsOf(query).toString()).toBe("ouvert=1&variation=baisse");
    expect(pageParamsOf(query)).toEqual({ isTradableNow: true, dayMove: "DOWN" });
    // Une valeur inconnue est ignorée, jamais envoyée au serveur
    expect(catalogueQueryOf(new URLSearchParams("ouvert=oui&variation=stable"))).toEqual(
      EMPTY_CATALOGUE_QUERY,
    );
  });

  it("n'écrit que les filtres choisis, et les envoie au serveur sous ses propres noms", () => {
    const query = { ...EMPTY_CATALOGUE_QUERY, sector: "FINANCIALS" as const, text: "  bnp " };

    expect(searchParamsOf(query).toString()).toBe("secteur=FINANCIALS&q=++bnp+");
    expect(pageParamsOf(query)).toEqual({ sector: "FINANCIALS", query: "bnp" });
    expect(hasFilters(query)).toBe(true);
    expect(hasFilters(EMPTY_CATALOGUE_QUERY)).toBe(false);
  });
});
