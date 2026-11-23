import { describe, expect, it } from "vitest";

import type { BacktestPerformanceResponse } from "@/shared/lib/api/generated/market-engine";
import { fakeBacktest } from "@/test/fake-strategies";

import {
  monthlyColumns,
  monthsBalance,
  monthsTakeaway,
  monthTitle,
  profitFactorText,
  underwaterValues,
  winRateFigure,
} from "./backtest-performance";

const PERFORMANCE: BacktestPerformanceResponse = {
  positions: {
    closedPositions: 0,
    winningPositions: 0,
    losingPositions: 0,
    winRate: null,
    averageGain: null,
    averageLoss: null,
    bestPosition: null,
    worstPosition: null,
    profitFactor: null,
    hasOpenPosition: true,
  },
  monthlyReturns: [
    { month: "2026-01", lastDay: "2026-01-30", simpleReturn: 0.005 },
    { month: "2026-02", lastDay: "2026-02-27", simpleReturn: 0.09 },
    { month: "2026-03", lastDay: "2026-03-31", simpleReturn: -0.07 },
  ],
  drawdown: [0, 0.05, 0.2, 0],
};

describe("mesures du journal et de la courbe, écrites pour l'écran (EXT-237)", () => {
  it("dit « non calculé » pour un backtest d'avant, et pourquoi il n'y a pas de taux sinon", () => {
    const [hold] = fakeBacktest().strategies;
    if (hold === undefined) {
      throw new Error("une stratégie attendue");
    }
    expect(winRateFigure(hold).value).toBe("Non calculé");
    expect(winRateFigure({ ...hold, performance: PERFORMANCE })).toEqual({
      value: "—",
      note: "Aucune position refermée : elle reste ouverte",
    });
  });

  it("nomme les mois en français et garde le signe de chaque rendement", () => {
    expect(monthTitle("2026-02")).toBe("février 2026");
    expect(monthlyColumns(PERFORMANCE).map((column) => column.axisLabel)).toEqual([
      "01/26",
      "02/26",
      "03/26",
    ]);
    const balance = monthsBalance(PERFORMANCE);
    expect(balance).toMatchObject({ positive: 2, negative: 1 });
    // Intl sépare le nombre et « % » d'une espace insécable : comparées comme des espaces
    expect(monthsTakeaway(balance).replace(/\s/g, " ")).toBe(
      "2 mois en hausse, 1 en baisse ; le meilleur : février 2026 (+9,0 %), le pire : mars 2026 (-7,0 %).",
    );
  });

  it("trace le drawdown sous zéro et n'invente pas de facteur de profit", () => {
    expect(underwaterValues(PERFORMANCE)).toEqual([0, -0.05, -0.2, 0]);
    expect(profitFactorText(null)).toBe("—");
    expect(profitFactorText(136 / 53)).toBe("2,57");
  });
});
