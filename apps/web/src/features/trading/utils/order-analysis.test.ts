import { describe, expect, it } from "vitest";

import type { ExecutionResponse } from "@/shared/lib/api/generated/core-api";

import { costTotals } from "./order-analysis";

function execution(overrides: Partial<ExecutionResponse>): ExecutionResponse {
  return {
    id: "e1",
    quantity: "10",
    price: "100.03",
    currency: "USD",
    notional: "1000.30",
    commission: "1.0003",
    spreadCost: "0.25",
    impactCost: "0.05",
    referencePrice: "100.00",
    modelVersion: "1.0.0",
    parametersVersion: 1,
    executedAt: "2026-11-11T15:00:00Z",
    priceSource: "REAL_DELAYED",
    priceMode: "REAL_DELAYED",
    priceQuotedAt: "2026-11-11T14:59:58Z",
    ...overrides,
  };
}

describe("coûts d'un ordre (EXT-76)", () => {
  it("additionne frais, fourchette et glissement de toutes les exécutions", () => {
    const totals = costTotals([
      execution({}),
      execution({ id: "e2", price: "100.05", notional: "1000.50", referencePrice: "100.02" }),
    ]);

    expect(totals?.quantity).toBe(20);
    expect(totals?.total).toBeCloseTo(2 * (1.0003 + 0.25 + 0.05));
    expect(totals?.averagePrice).toBeCloseTo(100.04);
    expect(totals?.referencePrice).toBeCloseTo(100.01);
    expect(totals?.share).toBeCloseTo(2.6006 / 2000.8);
  });

  it("ne dit rien sans exécution", () => {
    expect(costTotals([])).toBeNull();
  });
});
