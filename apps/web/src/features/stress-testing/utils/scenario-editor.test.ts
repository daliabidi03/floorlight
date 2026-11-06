import { describe, expect, it } from "vitest";

import type { ScenarioResponse } from "@/shared/lib/api/generated/risk-lab";

import { pathsOf, shockText, toScenarioRequest } from "./scenario-editor";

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
