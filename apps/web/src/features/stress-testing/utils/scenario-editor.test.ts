import { describe, expect, it } from "vitest";

import type { ScenarioResponse } from "@/shared/lib/api/generated/risk-lab";

import { horizonOptions, pathsOf, shockText, toScenarioRequest } from "./scenario-editor";

const MODEL = {
  shocks: [{ variable: "POLICY_RATE", label: "Taux", values: [3, 2] }],
} as ScenarioResponse;

describe("éditeur de scénario", () => {
  it("repart d'un modèle sur trois années", () => {
    expect(pathsOf(MODEL)).toEqual({ POLICY_RATE: [3, 2, 0] });
    expect(pathsOf(undefined)).toEqual({});
  });

  it("garde l'horizon et retire ce qui ne bouge pas", () => {
    const request = toScenarioRequest("Essai", "", 2, {
      POLICY_RATE: [3, 2, 1],
      GDP_GROWTH: [0, 0, -1],
    });

    expect(request).toEqual({
      name: "Essai",
      description: "",
      horizon: 2,
      shocks: [{ variable: "POLICY_RATE", values: [3, 2] }],
    });
  });

  it("écrit un écart avec son signe et son unité", () => {
    expect(shockText(-30, "%")).toBe("-30 %");
    expect(shockText(3, "points")).toBe("+3 points");
    expect(shockText(0.5, "points")).toBe("+0,5 point");
  });
});

describe("horizon d'un scénario (EXT-70)", () => {
  it("se dit en vraies années, celles de l'API", () => {
    expect(horizonOptions([2025, 2026, 2027]).map((option) => option.label)).toEqual([
      "jusqu'en 2025",
      "jusqu'en 2026",
      "jusqu'en 2027",
    ]);
  });

  it("dit le nombre d'années tant que l'API n'a pas répondu", () => {
    expect(horizonOptions(undefined).map((option) => option.label)).toEqual([
      "1 an",
      "2 ans",
      "3 ans",
    ]);
  });
});
