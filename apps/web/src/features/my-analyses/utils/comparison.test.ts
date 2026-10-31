import { describe, expect, it } from "vitest";

import { fakeBacktest } from "@/test/fake-strategies";

import {
  baseHundredCurves,
  comparedIdsOf,
  compareParamOf,
  comparisonTakeaway,
  defaultSeriesKeys,
  haveSameBasis,
  haveSamePeriod,
  seriesCandidates,
} from "./comparison";

const FIRST = fakeBacktest({ id: "b1" });
// Capital moitié moindre, une séance plus tard : 5 000 USD le 23/10, 5 600 USD le 26/10
const SECOND = fakeBacktest({
  id: "b2",
  initialCapital: "5000",
  firstDay: "2026-10-23",
  strategies: FIRST.strategies.slice(0, 1).map((hold) => ({
    ...hold,
    equity: [
      { day: "2026-10-23", value: "5000.00" },
      { day: "2026-10-26", value: "5600.00" },
    ],
  })),
});

/** Les indices en base 100 sont des nombres à virgule flottante : comparés à 4 décimales. */
function rounded(values: (number | null)[]): (number | null)[] {
  return values.map((value) => (value === null ? null : Number(value.toFixed(4))));
}

describe("comparaison de backtests enregistrés (UI-09)", () => {
  it("lit la sélection dans l'adresse : sans doublon, quatre au plus", () => {
    expect(comparedIdsOf(null)).toEqual([]);
    expect(comparedIdsOf("b1,b2,b1,,b3,b4,b5")).toEqual(["b1", "b2", "b3", "b4"]);
    expect(compareParamOf(["b1", "b2"])).toBe("b1,b2");
  });

  it("nomme chaque courbe par la lettre de son backtest", () => {
    expect(seriesCandidates([FIRST, SECOND]).map((series) => series.label)).toEqual([
      "A · Achat-conservation",
      "A · Croisement de moyennes mobiles",
      "B · Achat-conservation",
    ]);
  });

  it("propose au départ la meilleure stratégie de chaque backtest", () => {
    expect(defaultSeriesKeys([FIRST, SECOND])).toEqual(["b1/s2", "b2/s1"]);
  });

  it("ramène chaque courbe à 100 au départ, sur l'union des séances", () => {
    const series = seriesCandidates([FIRST, SECOND]).filter((item) =>
      ["b1/s1", "b2/s1"].includes(item.key),
    );

    const curves = baseHundredCurves(series);

    expect(curves.dates).toEqual(["2026-10-22", "2026-10-23", "2026-10-26"]);
    // 10 970,19 / 10 000 × 100 = 109,7019 ; 11 210 / 10 000 × 100 = 112,1
    expect(curves.values.map(rounded)[0]).toEqual([100, 109.7019, 112.1]);
    // Pas de valeur avant le début du second backtest ; 5 600 / 5 000 × 100 = 112
    expect(curves.values.map(rounded)[1]).toEqual([null, 100, 112]);
  });

  it("ne compare les montants qu'à devise et capital égaux, et signale des périodes différentes", () => {
    expect(haveSameBasis([FIRST, fakeBacktest({ id: "b3", initialCapital: "10000.00" })])).toBe(
      true,
    );
    expect(haveSameBasis([FIRST, SECOND])).toBe(false);
    expect(haveSameBasis([FIRST, fakeBacktest({ id: "b4", currency: "EUR" })])).toBe(false);
    expect(haveSamePeriod([FIRST, SECOND])).toBe(false);
  });

  it("dit quelle courbe finit en tête", () => {
    // Espaces insécables de fr-FR ramenées à des espaces ordinaires pour la lecture du test
    expect(comparisonTakeaway(seriesCandidates([FIRST, SECOND])).replace(/\s/gu, " ")).toBe(
      "A · Croisement de moyennes mobiles finit en tête : +23,4 % sur sa période, frais compris.",
    );
  });
});
