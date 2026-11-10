import { describe, expect, it } from "vitest";

import {
  catalogueQueryOf,
  EMPTY_CATALOGUE_QUERY,
  hasFilters,
  nextSort,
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
      priceNature: null,
      sort: null,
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

  it("lit et écrit la nature de la valeur en mots de l'adresse (EXT-60)", () => {
    const query = catalogueQueryOf(new URLSearchParams("nature=simulee"));

    expect(query).toEqual({ ...EMPTY_CATALOGUE_QUERY, priceNature: "SIMULATED" });
    expect(searchParamsOf(query).toString()).toBe("nature=simulee");
    expect(pageParamsOf(query)).toEqual({ priceNature: "SIMULATED" });
    expect(pageParamsOf(catalogueQueryOf(new URLSearchParams("nature=differee")))).toEqual({
      priceNature: "DELAYED",
    });
    // Un mot inconnu est ignoré
    expect(catalogueQueryOf(new URLSearchParams("nature=inventee"))).toEqual(EMPTY_CATALOGUE_QUERY);
  });

  it("n'écrit que les filtres choisis, et les envoie au serveur sous ses propres noms", () => {
    const query = { ...EMPTY_CATALOGUE_QUERY, sector: "FINANCIALS" as const, text: "  bnp " };

    expect(searchParamsOf(query).toString()).toBe("secteur=FINANCIALS&q=++bnp+");
    expect(pageParamsOf(query)).toEqual({ sector: "FINANCIALS", query: "bnp" });
    expect(hasFilters(query)).toBe(true);
    expect(hasFilters(EMPTY_CATALOGUE_QUERY)).toBe(false);
  });
});

describe("tri du catalogue dans l'adresse (EXT-22)", () => {
  it("lit et écrit le tri en français, et l'envoie en anglais au serveur", () => {
    const query = catalogueQueryOf(new URLSearchParams("tri=cours&ordre=desc"));

    expect(query.sort).toEqual({ column: "LAST_PRICE", direction: "DESC" });
    expect(searchParamsOf(query).toString()).toBe("tri=cours&ordre=desc");
    expect(pageParamsOf(query)).toEqual({ sort: "LAST_PRICE", order: "DESC" });
  });

  it("ignore une colonne inconnue", () => {
    expect(catalogueQueryOf(new URLSearchParams("tri=plaisir")).sort).toBeNull();
  });

  it("un chiffre se trie d'abord du plus grand, puis du plus petit, puis plus du tout", () => {
    const first = nextSort(null, "DAY_CHANGE");
    const second = nextSort(first, "DAY_CHANGE");

    expect(first).toEqual({ column: "DAY_CHANGE", direction: "DESC" });
    expect(second).toEqual({ column: "DAY_CHANGE", direction: "ASC" });
    expect(nextSort(second, "DAY_CHANGE")).toBeNull();
  });

  it("un texte se trie d'abord de A à Z", () => {
    expect(nextSort(null, "NAME")).toEqual({ column: "NAME", direction: "ASC" });
  });

  it("une autre colonne repart de son premier sens", () => {
    const sorted = nextSort(null, "LAST_PRICE");

    expect(nextSort(sorted, "CURRENCY")).toEqual({ column: "CURRENCY", direction: "ASC" });
  });
});
