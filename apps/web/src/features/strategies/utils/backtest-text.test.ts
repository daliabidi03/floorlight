import { describe, expect, it } from "vitest";

import { fakeBacktest } from "@/test/fake-strategies";

import { beatsBuyAndHold, comparisonTakeaway } from "./backtest-text";

/** Les espaces insécables de fr-FR (avant « % ») deviennent des espaces simples. */
function plain(text: string): string {
  return text.replace(/\s/g, " ");
}

describe("phrase « À retenir » d'un backtest", () => {
  const [hold, crossover] = fakeBacktest().strategies;

  it("compare la meilleure stratégie à l'achat-conservation, frais compris", () => {
    expect(plain(comparisonTakeaway(fakeBacktest().strategies))).toBe(
      "Croisement de moyennes mobiles en tête : +23,4 %, contre +12,1 % en achat-conservation, frais compris.",
    );
  });

  it("dit quand aucune stratégie active ne bat la référence", () => {
    expect(hold).toBeDefined();
    expect(crossover).toBeDefined();
    if (hold === undefined || crossover === undefined) {
      return;
    }
    const losing = { ...crossover, metrics: { ...crossover.metrics, totalReturn: 0.05 } };

    expect(plain(comparisonTakeaway([hold, losing]))).toBe(
      "Achat-conservation en tête : +12,1 %. Aucune stratégie active n'a fait mieux que l'achat-conservation, frais compris.",
    );
    expect(plain(comparisonTakeaway([losing]))).toBe(
      "Croisement de moyennes mobiles en tête : +5,0 %, frais compris.",
    );
    expect(comparisonTakeaway([])).toBe("");
  });
});

describe("verdict d'un backtest face à « acheter et garder » (EXT-250)", () => {
  const [reference, active] = fakeBacktest().strategies;
  const withReturn = <T extends { metrics: { totalReturn: number } }>(item: T, value: number) => ({
    ...item,
    metrics: { ...item.metrics, totalReturn: value },
  });

  it("dit oui seulement quand une stratégie active fait mieux", () => {
    expect(reference?.templateId).toBe("buy-and-hold");
    if (reference === undefined || active === undefined) return;
    expect(beatsBuyAndHold([withReturn(reference, 0.1), withReturn(active, 0.2)])).toBe(true);
    expect(beatsBuyAndHold([withReturn(reference, 0.1), withReturn(active, 0.1)])).toBe(false);
  });

  it("ne tranche pas sans référence, ou quand elle est seule", () => {
    if (reference === undefined || active === undefined) return;
    expect(beatsBuyAndHold([active])).toBeNull();
    expect(beatsBuyAndHold([reference])).toBeNull();
  });
});
