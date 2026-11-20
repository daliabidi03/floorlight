import { describe, expect, it } from "vitest";

import type { StressRunSummaryResponse } from "@/shared/lib/api/generated/risk-lab";

import { bankScenarioHeatmap } from "./bank-scenario-heatmap";

function run(
  id: string,
  scenarioCode: string,
  banks: { code: string; worstZone: string; profileNote?: string | null }[],
): StressRunSummaryResponse {
  return {
    id,
    scenarioCode,
    scenarioName: scenarioCode === "RATE_SHOCK" ? "Hausse des taux" : "Brexit",
    computedAt: "2026-11-20T09:00:00Z",
    horizon: 3,
    baseYear: 2024,
    severity: "MODERATE",
    isPublished: false,
    years: [2025, 2026, 2027],
    testedBanks: banks.map((bank) => ({
      code: bank.code,
      name: bank.code === "TN-BIAT" ? "BIAT" : bank.code,
      solvencyStart: 0.15,
      solvencyLowest: 0.11,
      worstZone: bank.worstZone,
      profileNote: bank.profileNote ?? null,
    })),
  };
}

describe("carte banques × scénarios de l'analyste (EXT-204)", () => {
  it("garde pour chaque couple le test le plus récent, et laisse vide un couple jamais testé", () => {
    const heatmap = bankScenarioHeatmap([
      run("r3", "RATE_SHOCK", [{ code: "TN-BIAT", worstZone: "RED" }]),
      run("r2", "BREXIT_2016", [
        { code: "TN-BIAT", worstZone: "GREEN" },
        { code: "TN-WIFAK", worstZone: "ORANGE" },
      ]),
      run("r1", "RATE_SHOCK", [{ code: "TN-BIAT", worstZone: "GREEN" }]),
    ]);

    expect(heatmap.scenarios.map((scenario) => scenario.name)).toEqual([
      "Hausse des taux",
      "Brexit",
    ]);
    const biat = heatmap.banks.find((bank) => bank.code === "TN-BIAT");
    expect(biat?.name).toBe("BIAT");
    expect(biat?.cells.map((cell) => cell?.zone)).toEqual(["RED", "GREEN"]);
    expect(biat?.cells[0]?.runId).toBe("r3");
    const wifak = heatmap.banks.find((bank) => bank.code === "TN-WIFAK");
    expect(wifak?.cells.map((cell) => cell?.zone ?? null)).toEqual([null, "ORANGE"]);
  });

  it("garde l'étiquette d'une banque fictive dans son nom (EXT-181)", () => {
    const heatmap = bankScenarioHeatmap([
      run("r1", "RATE_SHOCK", [
        { code: "CONVENTIONAL-C", worstZone: "RED", profileNote: "Banque fictive — démonstration" },
      ]),
    ]);

    expect(heatmap.banks[0]?.name).toBe("CONVENTIONAL-C (Banque fictive — démonstration)");
  });
});
