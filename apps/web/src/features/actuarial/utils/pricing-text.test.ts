import { describe, expect, it } from "vitest";

import type { PricingModelResponse } from "@/shared/lib/api/generated/risk-lab";

import { bestModel, costWarning, lorenzDates, modelTakeaway, shareLabel } from "./pricing-text";

const MEASURES: PricingModelResponse["measures"] = {
  premiumDeviance: 33.38,
  frequencyDeviance: 0.45,
  costDeviance: 1.38,
  gini: 0.374,
  predictedToObserved: 0.96,
  exposureShares: [0, 0.5, 1],
  claimShares: [0, 0.25, 1],
};

function model(name: string, measures: Partial<typeof MEASURES> = {}): PricingModelResponse {
  return {
    id: name,
    name,
    algorithm: "GLM",
    algorithmLabel: "GLM",
    variables: [],
    measures: { ...MEASURES, ...measures },
    reference: { ...MEASURES, premiumDeviance: 34.09, costDeviance: 1.4, gini: 0 },
    importance: [],
    spread: 0.2,
    trainRows: 80000,
    testRows: 20000,
    seed: 1,
    mlflowRunId: "r",
    createdAt: "2026-11-06T10:00:00Z",
    method: "m",
  };
}

describe("Textes de la tarification", () => {
  it("garde le tarif qui classe le mieux", () => {
    const models = [model("A", { gini: 0.31 }), model("B", { gini: 0.37 })];

    expect(bestModel(models)?.name).toBe("B");
    expect(bestModel([])).toBeNull();
  });

  it("dit si le tarif bat la prime unique", () => {
    expect(modelTakeaway(model("A"))).toBe(
      "A bat la prime unique : déviance 33,38 contre 34,09, Gini 0,374.",
    );
    expect(modelTakeaway(model("B", { premiumDeviance: 35 }))).toContain(
      "ne bat pas la prime unique",
    );
  });

  it("prévient quand le coût moyen seul fait moins bien que la référence", () => {
    expect(costWarning(model("A"))).toBeNull();
    expect(costWarning(model("B", { costDeviance: 1.5 }))).toContain("1,50 contre 1,40");
    expect(costWarning(model("C", { costDeviance: null }))).toBeNull();
  });

  it("écrit les parts d'exposition comme des pourcentages", () => {
    expect(lorenzDates(model("A"))).toEqual(["0", "0.5", "1"]);
    expect(shareLabel("0.5")).toMatch(/^50\s%$/);
  });
});
