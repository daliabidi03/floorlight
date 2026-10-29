import { describe, expect, it } from "vitest";

import { fakePerformance } from "@/test/fake-portfolios";

import { orderedReturns, performanceTakeaway, signedRate } from "./performance-curve";

function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

describe("Performance du portefeuille (UI-05)", () => {
  it("range les périodes de la plus courte à « depuis le début »", () => {
    expect(orderedReturns(fakePerformance().returns).map((result) => result.period)).toEqual([
      "ONE_DAY",
      "ONE_MONTH",
      "SINCE_START",
    ]);
  });

  it("écrit chaque rendement avec son signe", () => {
    expect(normalizeSpaces(signedRate(0.029))).toBe("+2,9 %");
    expect(normalizeSpaces(signedRate(-0.0125))).toBe("-1,3 %");
    expect(normalizeSpaces(signedRate(0))).toBe("0,0 %");
  });

  it("compare le portefeuille à son indice, en points", () => {
    // 2,9 % contre 2,0 % : 0,9 point de mieux
    expect(normalizeSpaces(performanceTakeaway(fakePerformance()))).toBe(
      "depuis le début, votre portefeuille fait +2,9 %, contre +2,0 % pour le S&P 500 : 0,9 point de mieux que l'indice.",
    );
    const behind = fakePerformance({
      returns: [
        {
          period: "SINCE_START",
          startDay: "2026-10-27",
          portfolioReturn: -0.01,
          valueChange: "-100.00",
          benchmarkReturn: 0.025,
          isSinceStart: true,
        },
      ],
    });
    expect(normalizeSpaces(performanceTakeaway(behind))).toBe(
      "depuis le début, votre portefeuille fait -1,0 %, contre +2,5 % pour le S&P 500 : 3,5 points de moins que l'indice.",
    );
    expect(performanceTakeaway(fakePerformance({ returns: [] }))).toBeNull();
  });
});
