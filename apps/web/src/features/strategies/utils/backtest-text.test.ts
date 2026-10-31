import { describe, expect, it } from "vitest";

import { fakeBacktest } from "@/test/fake-strategies";

import { comparisonTakeaway } from "./backtest-text";

/** Les espaces insécables de fr-FR (avant « % ») deviennent des espaces simples. */
function plain(text: string): string {
  return text.replace(/\s/g, " ");
}

describe("phrase « À retenir » d'un backtest", () => {
  const [hold, crossover] = fakeBacktest().strategies;

  it("compare la meilleure stratégie à l'achat-conservation, frais compris", () => {
    expect(plain(comparisonTakeaway(fakeBacktest().strategies))).toBe(
      "Croisement de moyennes mobiles finit en tête : +23,4 %, contre +12,1 % pour l'achat-conservation, frais compris.",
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
      "Achat-conservation finit en tête : +12,1 %. Aucune stratégie active n'a fait mieux que l'achat-conservation, frais compris.",
    );
    expect(plain(comparisonTakeaway([losing]))).toBe(
      "Croisement de moyennes mobiles finit en tête : +5,0 %, frais compris.",
    );
    expect(comparisonTakeaway([])).toBe("");
  });
});
