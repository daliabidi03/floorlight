import { describe, expect, it } from "vitest";

import type { AllocationResponse } from "@/shared/lib/api/generated/core-api";

import { allocationSlicesOf } from "./allocation-donut";

/** Un portefeuille de 100 358,29 USD : 71 261,29 de liquidités et 29 097,00 d'actions. */
const ALLOCATION: AllocationResponse = {
  totalValue: "100358.29",
  byAssetClass: [
    { key: "CASH", value: "71261.29", share: "0.7101" },
    { key: "EQUITY", value: "29097.00", share: "0.2899" },
    { key: "BOND", value: "0.00", share: "0.0000" },
  ],
  byCurrency: [{ key: "USD", value: "100358.29", share: "1" }],
  isValuationComplete: true,
};

describe("allocationSlicesOf (EXT-228)", () => {
  it("donne une part par classe détenue, dont la somme est la valeur totale du portefeuille", () => {
    const slices = allocationSlicesOf(ALLOCATION, "USD");
    expect(slices.map((slice) => slice.label)).toEqual(["Liquidités", "Actions"]);
    // 71 261,29 + 29 097,00 = 100 358,29 : l'anneau redonne le total écrit au centre
    const total = slices.reduce((sum, slice) => sum + Math.round(slice.value * 100), 0);
    expect(total).toBe(Math.round(Number(ALLOCATION.totalValue) * 100));
    expect(slices[0]?.shareText).toMatch(/^71,0\s%$/);
  });

  it("garde la couleur de chaque classe, quel que soit son rang", () => {
    const [cash, equity] = allocationSlicesOf(ALLOCATION, "USD");
    expect(cash?.color).toBe("var(--ray-cash)");
    expect(equity?.color).not.toBe(cash?.color);
  });
});
