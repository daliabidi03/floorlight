import { describe, expect, it } from "vitest";

import type { BacktestSummaryResponse } from "@/shared/lib/api/generated/market-engine";

import { backtestResult } from "./analysis-result";

const BACKTEST: BacktestSummaryResponse = {
  id: "b1",
  name: "Deux stratégies sur KO",
  symbol: "KO",
  currency: "USD",
  firstDay: "2025-01-02",
  lastDay: "2025-12-30",
  initialCapital: "10000.00",
  isSynthetic: false,
  createdAt: "2026-12-15T12:00:00Z",
  strategies: [
    { name: "Momentum", totalReturn: 0.04 },
    { name: "Achat conservé", totalReturn: 0.12 },
  ],
};

describe("backtestResult", () => {
  it("nomme la meilleure stratégie et son rendement", () => {
    expect(backtestResult(BACKTEST)).toMatch(/^Meilleure : Achat conservé \+12,0/);
  });

  it("ne parle pas de « meilleure » quand une seule stratégie a été testée", () => {
    const only = { ...BACKTEST, strategies: BACKTEST.strategies.slice(0, 1) };
    expect(backtestResult(only)).toMatch(/^Momentum \+4,0/);
  });

  it("ne dit rien sans stratégie", () => {
    expect(backtestResult({ ...BACKTEST, strategies: [] })).toBeNull();
  });
});
