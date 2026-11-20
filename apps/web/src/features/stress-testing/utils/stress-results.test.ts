import { describe, expect, it } from "vitest";

import type {
  BankResultResponse,
  HeatRowResponse,
  StressRunResponse,
} from "@/shared/lib/api/generated/risk-lab";

import {
  chartedLines,
  heatmapTakeaway,
  trajectoryDates,
  trajectoryLines,
  trajectoryTakeaway,
  trajectoryYear,
  typeSummaries,
  typeTakeaway,
  yearSpan,
} from "./stress-results";
import { NO_ANALYSES, SUMMARY_EXTRAS } from "@/test/fake-stress-analyses";

function bank(
  bankCode: string,
  bankType: BankResultResponse["bankType"],
  start: number,
  values: number[],
): BankResultResponse {
  return {
    bankCode,
    bankName: `Banque ${bankCode}`,
    bankType,
    origin: "SYNTHETIC",
    indicators: [
      {
        code: "SOLVENCY_RATIO",
        label: "Ratio de solvabilité",
        start,
        values,
        zones: values.map(() => "GREEN"),
      },
    ],
    creditLosses: 0,
    marketLosses: 0,
    revenueLosses: 0,
    absorbedByDepositors: 0,
    equityImpact: 0,
    capitalNeed: 0,
    resilienceScore: 80,
    yearsBeforeBreach: null,
    breachYear: null,
    worstZone: "GREEN",
    currency: "TND",
    profileNote: null,
  };
}

function runOf(banks: BankResultResponse[]): StressRunResponse {
  return {
    ...SUMMARY_EXTRAS,
    ...NO_ANALYSES,
    id: "run-1",
    scenarioCode: "RECESSION",
    scenarioName: "Récession",
    scenarioDescription: "Une récession.",
    computedAt: "2026-11-06T09:00:00Z",
    horizon: 2,
    baseYear: 2024,
    years: [2025, 2026],
    shocks: [],
    gdpSensitivity: 0,
    unemploymentSensitivity: 0,
    rateSensitivity: 0,
    method: "Bilan statique.",
    banks,
  };
}

function heatRow(name: string, zones: ("GREEN" | "RED")[]): HeatRowResponse {
  return {
    code: name,
    name,
    cells: zones.map((zone, index) => ({
      code: String(index),
      label: "Indicateur",
      worst: 0.1,
      change: 0,
      zone,
    })),
  };
}

describe("Trajectoires des indicateurs", () => {
  it("part des bilans de fin 2024, puis dit les vraies années du scénario (EXT-70)", () => {
    const dates = trajectoryDates({ baseYear: 2024, years: [2025, 2026] });

    expect(dates).toEqual(["2024-12-31", "2025-12-31", "2026-12-31"]);
    expect(dates.map(trajectoryYear)).toEqual(["2024", "2025", "2026"]);
  });

  it("met le départ avant les années du scénario", () => {
    const [line] = trajectoryLines(
      runOf([bank("A", "ISLAMIC", 0.134, [0.12, 0.09])]),
      "SOLVENCY_RATIO",
    );

    expect(line?.values).toEqual([0.134, 0.12, 0.09]);
  });

  it("nomme la banque au plus grand écart, même quand elle remonte en fin de scénario", () => {
    const run = runOf([
      bank("A", "ISLAMIC", 0.14, [0.1, 0.13]),
      bank("B", "CONVENTIONAL", 0.145, [0.12, 0.061]),
    ]);

    expect(trajectoryTakeaway(run, "SOLVENCY_RATIO")).toMatch(
      /^Le plus grand écart : Banque B, de 14,5\s%\sà 6,1\s%/,
    );
  });

  it("garde les 6 banques qui bougent le plus quand il y en a 8", () => {
    const moves = [0.01, 0.08, 0.02, 0.07, 0.03, 0.06, 0.04, 0.05];
    const lines = moves.map((move, index) => ({
      key: String(index),
      label: String(index),
      values: [0.14, 0.14 - move],
    }));

    const charted = chartedLines(lines);

    expect(charted).toHaveLength(6);
    expect(charted.map((line) => line.key)).not.toContain("0");
    expect(charted.map((line) => line.key)).not.toContain("2");
  });
});

describe("Comparaison par type de banque (ST-RES-06)", () => {
  it("fait la moyenne de chaque type : à la main, -8 et -5 points", () => {
    const summaries = typeSummaries(
      runOf([
        bank("A", "CONVENTIONAL", 0.15, [0.1, 0.06]),
        bank("B", "CONVENTIONAL", 0.13, [0.1, 0.06]),
        bank("C", "ISLAMIC", 0.14, [0.1, 0.09]),
      ]),
    );

    expect(summaries.map((summary) => summary.bankCount)).toEqual([2, 1]);
    expect(summaries[0]?.solvencyChange).toBeCloseTo(-0.08);
    expect(summaries[1]?.solvencyChange).toBeCloseTo(-0.05);
    expect(typeTakeaway(summaries)).toMatch(
      /^Les banques conventionnelles perdent 3,0\spts de solvabilité de plus que les islamiques\.$/,
    );
  });

  it("ne compare rien quand le test ne compte qu'un type", () => {
    expect(typeSummaries(runOf([bank("A", "ISLAMIC", 0.14, [0.1])]))).toEqual([]);
  });

  it("dit l'égalité plutôt qu'un écart de zéro", () => {
    const summaries = typeSummaries(
      runOf([bank("A", "CONVENTIONAL", 0.14, [0.1]), bank("B", "ISLAMIC", 0.14, [0.1])]),
    );

    expect(typeTakeaway(summaries)).toBe(
      "Les deux types de banques perdent autant de solvabilité.",
    );
  });
});

describe("Carte de chaleur (ST-RES-07)", () => {
  it("nomme le scénario qui met le plus d'indicateurs en zone rouge", () => {
    const rows = [heatRow("Doux", ["GREEN", "RED"]), heatRow("Dur", ["RED", "RED"])];

    expect(heatmapTakeaway(rows)).toBe(
      "Scénario le plus dur : Dur, avec 2 indicateurs en zone rouge.",
    );
  });

  it("le dit quand aucun scénario n'atteint la zone rouge", () => {
    expect(heatmapTakeaway([heatRow("Doux", ["GREEN"])])).toBe(
      "Aucun scénario ne fait passer un indicateur en zone rouge pour cette banque.",
    );
  });
});

describe("années d'un scénario (EXT-70)", () => {
  it("se disent en vraies années", () => {
    expect(yearSpan([2025, 2026, 2027])).toBe("2025 à 2027");
    expect(yearSpan([2025])).toBe("2025");
    expect(yearSpan([])).toBe("");
  });
});
