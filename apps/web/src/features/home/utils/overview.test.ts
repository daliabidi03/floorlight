import { describe, expect, it } from "vitest";

import { fakeMovers, fakeOverviewItem, fakeVisitorSummary } from "@/test/fake-home";

import {
  dataKindsOf,
  formatOverviewValue,
  moversTakeaway,
  rankingMeasure,
  rateChangeText,
  sharedDataKinds,
  summaryTakeaway,
  unitOf,
} from "./overview";

function spaces(text: string): string {
  return text.replace(/[\u00a0\u202f]/g, " ");
}

describe("résumé des marchés : textes calculés sur les données (ADR-022)", () => {
  it("écrit un cours avec 2 décimales, une devise sous 10 avec 4, un taux en %", () => {
    expect(spaces(formatOverviewValue(fakeOverviewItem({ lastValue: 9090.5 })))).toBe("9 090,50");
    expect(formatOverviewValue(fakeOverviewItem({ lastValue: 1.08421 }))).toBe("1,0842");
    expect(spaces(formatOverviewValue(fakeOverviewItem({ kind: "RATE", lastValue: 4.5 })))).toBe(
      "4,50 %",
    );
    expect(formatOverviewValue(fakeOverviewItem({ lastValue: null }))).toBe("—");
  });

  it("une même colonne garde deux décimales, sans perdre la précision d'un cours sous 10", () => {
    // 9,7800 TND et 10,53 TND côte à côte : les zéros de fin ne sont plus écrits
    expect(formatOverviewValue(fakeOverviewItem({ lastValue: 9.78 }))).toBe("9,78");
    expect(formatOverviewValue(fakeOverviewItem({ lastValue: 10.53 }))).toBe("10,53");
    expect(formatOverviewValue(fakeOverviewItem({ lastValue: 9.7825 }))).toBe("9,7825");
    expect(formatOverviewValue(fakeOverviewItem({ lastValue: 9.5 }))).toBe("9,50");
  });

  it("une liste dont tous les chiffres ont la même nature la dit une fois", () => {
    const simulated = fakeOverviewItem({ hasSyntheticHistory: true });
    const computed = fakeOverviewItem({ provider: "OFFICIAL_CURVE", hasSyntheticHistory: false });

    expect(dataKindsOf(simulated)).toEqual(["simulated", "synthetic"]);
    expect(dataKindsOf(computed)).toEqual(["computed"]);
    expect(sharedDataKinds([simulated, { ...simulated, symbol: "AB" }])).toEqual([
      "simulated",
      "synthetic",
    ]);
    expect(sharedDataKinds([simulated, computed])).toBeNull();
    expect(sharedDataKinds([])).toBeNull();
  });

  it("l'unité est la devise, et rien pour un taux", () => {
    expect(unitOf(fakeOverviewItem())).toBe("TND");
    expect(unitOf(fakeOverviewItem({ kind: "RATE", unit: "%" }))).toBe("");
  });

  it("l'écart d'un taux est écrit en points, signé", () => {
    expect(rateChangeText(fakeOverviewItem({ kind: "RATE", change: 0.05 }))).toBe("+0,05 pt");
    expect(rateChangeText(fakeOverviewItem({ kind: "RATE", change: -0.1 }))).toBe("-0,10 pt");
    expect(rateChangeText(fakeOverviewItem())).toBeUndefined();
  });

  it("dit la mesure d'un classement : activité relative, amplitude ou volatilité annuelle", () => {
    const item = fakeOverviewItem({ relativeVolume: 2.5, volatility: 0.3 });
    expect(spaces(rankingMeasure(item, "MOST_ACTIVE", "ONE_DAY") ?? "")).toBe(
      "Activité × 2,5 de l'habitude",
    );
    expect(spaces(rankingMeasure(item, "MOST_VOLATILE", "ONE_DAY") ?? "")).toBe(
      "Amplitude du jour 30,0 %",
    );
    expect(spaces(rankingMeasure(item, "MOST_VOLATILE", "ONE_YEAR") ?? "")).toBe(
      "Volatilité 30 % par an",
    );
    expect(
      rankingMeasure(fakeOverviewItem({ relativeVolume: null }), "MOST_ACTIVE", "ONE_DAY"),
    ).toBeNull();
  });

  it("« À retenir » compte les indices qui montent et nomme le plus fort mouvement", () => {
    expect(spaces(summaryTakeaway(fakeVisitorSummary()))).toBe(
      "Depuis la clôture de la veille, 1 indice sur 1 monte ; le plus fort mouvement : TUNINDEX, qui monte de 1,00 %.",
    );
    expect(summaryTakeaway({ ...fakeVisitorSummary(), indices: [] })).toBe(
      "Aucun indice n'est encore mesuré sur cette période.",
    );
  });

  it("« À retenir » d'un marché nomme sa plus forte hausse et sa plus forte baisse", () => {
    expect(spaces(moversTakeaway(fakeMovers()))).toBe(
      "Depuis la clôture de la veille, Amen Bank mène la hausse (+5,00 %), Air Liquide Tunisie la baisse (-10,00 %), sur 2 instruments classés.",
    );
  });
});
