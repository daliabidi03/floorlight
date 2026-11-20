import { describe, expect, it } from "vitest";

import type { ScenarioResponse } from "@/shared/lib/api/generated/risk-lab";

import {
  authorPaths,
  deducibleVariables,
  horizonOptions,
  lockedOf,
  mergeDerived,
  pathsOf,
  shockText,
  toDeriveRequest,
  toScenarioRequest,
} from "./scenario-editor";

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

describe("verrouiller ou laisser le modèle déduire (EXT-167)", () => {
  const deducible = deducibleVariables([
    { target: "GDP_GROWTH", isRetained: true },
    { target: "UNEMPLOYMENT", isRetained: true },
    { target: "INFLATION", isRetained: false },
  ]);

  it("seules les conséquences des relations retenues se déduisent", () => {
    expect([...deducible]).toEqual(["GDP_GROWTH", "UNEMPLOYMENT"]);
  });

  it("donne au modèle les chocs de l'auteur, sans les variables qu'il laisse déduire", () => {
    const paths = { TOURISM: [-40, -40, -20], GDP_GROWTH: [-4, 0, 2], UNEMPLOYMENT: [1, 1, 1] };

    const inputs = authorPaths(paths, deducible, ["UNEMPLOYMENT"]);

    expect(Object.keys(inputs)).toEqual(["TOURISM", "UNEMPLOYMENT"]);
    expect(toDeriveRequest(2, inputs, ["UNEMPLOYMENT", "GDP_GROWTH"])).toEqual({
      horizon: 2,
      shocks: [
        { variable: "TOURISM", values: [-40, -40] },
        { variable: "UNEMPLOYMENT", values: [1, 1] },
      ],
      locked: ["UNEMPLOYMENT"],
    });
  });

  it("garde verrouillé ce que l'auteur d'un modèle a fixé, pas ce qu'il a déduit", () => {
    const scenario = {
      shocks: [
        { variable: "TOURISM", label: "", unit: "%", values: [-40] },
        { variable: "GDP_GROWTH", label: "", unit: "points", values: [-4.6] },
        { variable: "UNEMPLOYMENT", label: "", unit: "points", values: [0.7] },
      ],
      derivedVariables: ["GDP_GROWTH" as const],
    };

    expect(lockedOf(scenario, deducible)).toEqual(["UNEMPLOYMENT"]);
  });

  it("complète les chocs de l'auteur par les seules variables déduites, sur trois années", () => {
    const merged = mergeDerived(
      { TOURISM: [-40, -40, -20] },
      {
        shocks: [
          { variable: "TOURISM", label: "Tourisme", values: [-40, -40] },
          { variable: "GDP_GROWTH", label: "Croissance", values: [-4.6, 0] },
        ],
        derivedVariables: ["GDP_GROWTH"],
      },
    );

    expect(merged).toEqual({ TOURISM: [-40, -40, -20], GDP_GROWTH: [-4.6, 0, 0] });
  });
});
