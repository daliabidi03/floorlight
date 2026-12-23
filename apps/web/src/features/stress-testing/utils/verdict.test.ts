import { describe, expect, it } from "vitest";

import type {
  BankResultResponse,
  IndicatorGuideResponse,
  StressRunResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { FAKE_STRESS_GUIDE } from "@/test/fake-stress-guide";

import {
  demoSteps,
  keyFigures,
  resilienceSentence,
  verdictCounts,
  verdictLabel,
  verdictOf,
  verdictReason,
  watchNote,
} from "./verdict";

const GUIDE: IndicatorGuideResponse[] = FAKE_STRESS_GUIDE.indicators;

function bank(overrides: Partial<BankResultResponse> = {}): BankResultResponse {
  return {
    bankCode: "CONVENTIONAL-SECTOR",
    bankName: "Banques conventionnelles tunisiennes",
    bankType: "CONVENTIONAL",
    origin: "COMPUTED",
    indicators: [
      {
        code: "SOLVENCY_RATIO",
        label: "Ratio de solvabilité",
        start: 0.134,
        values: [0.126, 0.118, 0.095],
        zones: ["GREEN", "ORANGE", "RED"],
      },
    ],
    creditLosses: 120,
    marketLosses: 30,
    revenueLosses: 10,
    absorbedByDepositors: 0,
    equityImpact: -160,
    capitalNeed: 42,
    resilienceScore: 0,
    yearsBeforeBreach: 3,
    breachYear: 2027,
    worstZone: "RED",
    currency: "TND",
    profileNote: null,
    ...overrides,
  };
}

function spaces(text: string): string {
  return text.replace(/[\u00a0\u202f]/g, " ");
}

describe("verdict d'un stress test (EXT-91)", () => {
  it("fragile si la solvabilité franchit son minimum ; un autre indicateur rouge reste à surveiller", () => {
    expect(verdictOf(bank(), keyFigures(bank(), GUIDE))).toBe("FRAGILE");
    const roaOnly = bank({
      breachYear: null,
      worstZone: "RED",
      indicators: [
        {
          code: "SOLVENCY_RATIO",
          label: "Ratio de solvabilité",
          start: 0.145,
          values: [0.13, 0.115, 0.107],
          zones: ["GREEN", "ORANGE", "ORANGE"],
        },
        {
          code: "ROA",
          label: "ROA",
          start: 0.009,
          values: [-0.012, -0.004, 0.002],
          zones: ["RED", "RED", "ORANGE"],
        },
      ],
    });
    const figures = keyFigures(roaOnly, GUIDE);
    expect(verdictOf(roaOnly, figures)).toBe("RESISTS");
    expect(verdictReason(roaOnly, figures, [2025, 2026, 2027])).toBe(
      "Solvabilité et liquidité restent au-dessus de leurs seuils.",
    );
    expect(spaces(watchNote(roaOnly, GUIDE, [2025, 2026, 2027]) ?? "")).toBe(
      "À surveiller : la rentabilité des actifs (ROA) en zone rouge en 2025 (-1,2 %).",
    );
  });

  it("donne la solvabilité avant et au plus bas, face au minimum réglementaire de 10 %", () => {
    const [solvency] = keyFigures(bank(), GUIDE);
    expect(solvency).toMatchObject({
      code: "SOLVENCY_RATIO",
      before: 0.134,
      worst: 0.095,
      threshold: 0.1,
      isRegulatory: true,
      isBreached: true,
    });
    expect(solvency?.explanation).toContain("minimum réglementaire de 10 %");
  });

  it("nuance un verdict tenu avec presque plus de marge, sans changer la règle", () => {
    expect(verdictLabel(bank({ resilienceScore: 15 }), "RESISTS")).toBe("Résiste de justesse");
    expect(verdictLabel(bank({ resilienceScore: 25 }), "RESISTS")).toBe("Résiste");
    expect(verdictLabel(bank({ resilienceScore: 0 }), "FRAGILE")).toBe("Fragile");
  });

  it("dit en mots simples le seuil franchi et l'année", () => {
    const fragile = bank();
    expect(spaces(verdictReason(fragile, keyFigures(fragile, GUIDE), [2025, 2026, 2027]))).toBe(
      "La solvabilité passe sous 10,0 % en 2027.",
    );
  });

  it("raconte la démo en quatre phrases courtes : banque, crise, effets, verdict", () => {
    const run = {
      scenarioName: "Hausse des taux",
      baseYear: 2024,
      years: [2025, 2026, 2027],
      banks: [bank({ bankName: "Banques conventionnelles tunisiennes (19)" })],
    } as unknown as StressRunResponse;
    expect(demoSteps(run, GUIDE).map(spaces)).toEqual([
      "Les 19 banques conventionnelles tunisiennes, vues comme une seule : solvabilité de 13,4 %.",
      "Crise : hausse des taux, de 2025 à 2027.",
      "Sa solvabilité tombe à 9,5 % au plus bas (minimum 10,0 %).",
      "Fragile : la solvabilité passe sous 10,0 % en 2027.",
    ]);
  });
});

describe("chiffres clés de l'espace de résultats (EXT-181)", () => {
  it("compte à part les banques fragiles et celles qui résistent avec un point à surveiller", () => {
    const fragile = bank({ bankCode: "BIAT" });
    const watched = bank({
      bankCode: "WIFAK",
      breachYear: null,
      worstZone: "RED",
      indicators: [
        {
          code: "SOLVENCY_RATIO",
          label: "Ratio de solvabilité",
          start: 0.145,
          values: [0.13, 0.12, 0.118],
          zones: ["GREEN", "ORANGE", "ORANGE"],
        },
        {
          code: "ROA",
          label: "ROA",
          start: 0.009,
          values: [-0.012, -0.004, 0.002],
          zones: ["RED", "RED", "ORANGE"],
        },
      ],
    });
    const calm = bank({
      bankCode: "UIB",
      breachYear: null,
      worstZone: "GREEN",
      indicators: [
        {
          code: "SOLVENCY_RATIO",
          label: "Ratio de solvabilité",
          start: 0.16,
          values: [0.155, 0.15, 0.149],
          zones: ["GREEN", "GREEN", "GREEN"],
        },
      ],
    });

    // Avant : « Dans le rouge, 2 sur 3 » comptait aussi la banque qui résiste
    expect(verdictCounts([fragile, watched, calm], GUIDE)).toEqual({
      count: 3,
      fragile: 1,
      watched: 1,
    });
  });

  it("ne compte pas deux fois une banque fragile qui a aussi un autre indicateur rouge", () => {
    const both = bank({
      indicators: [
        ...bank().indicators,
        {
          code: "ROA",
          label: "ROA",
          start: 0.009,
          values: [-0.012, -0.004, 0.002],
          zones: ["RED", "RED", "ORANGE"],
        },
      ],
    });

    expect(verdictCounts([both], GUIDE)).toEqual({ count: 1, fragile: 1, watched: 0 });
  });
});

describe("phrase qui relie le verdict au score de résilience (EXT-242, R-19)", () => {
  it("dit la part de la marge gardée au plus bas, comme le score F-ST-11", () => {
    // Départ 14 %, plus bas 12 %, minimum 10 % : 50 (exemple de docs/formules.md)
    expect(resilienceSentence(50)).toBe(
      "Au plus bas, la banque garde 50 % de sa marge au-dessus du minimum.",
    );
    expect(resilienceSentence(15.4)).toBe(
      "Au plus bas, la banque garde 15 % de sa marge au-dessus du minimum.",
    );
  });

  it("dit qu'il ne reste plus de marge à 0", () => {
    expect(resilienceSentence(0)).toBe(
      "Au plus bas, la banque n'a plus de marge au-dessus du minimum.",
    );
  });
});
