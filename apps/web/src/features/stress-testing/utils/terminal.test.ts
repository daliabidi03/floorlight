import { describe, expect, it } from "vitest";

import type { BankResultResponse } from "@/shared/lib/api/generated/risk-lab";
import { FAKE_STRESS_GUIDE } from "@/test/fake-stress-guide";
import { FULL_RUN } from "@/test/fake-stress-run";

import { keyFigures, verdictOf } from "./verdict";
import {
  comparisonBars,
  finalAndWorst,
  isBankGroup,
  keyDrivers,
  lossBreakdown,
  marginToThreshold,
  relaunchPath,
  relaunchStart,
  terminalSteps,
} from "./terminal";

/** Le premier élément, ou un échec clair : le test ne continue jamais sur une valeur absente. */
function present<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error("valeur attendue");
  }
  return value;
}

const SECTOR: BankResultResponse = present(FULL_RUN.banks[0]);

/** Une vraie banque qui tient : 14 % → 11 % au plus bas, minimum à 10 %. */
const RESISTING: BankResultResponse = {
  ...SECTOR,
  bankCode: "TN-BIAT",
  bankName: "BIAT",
  indicators: [
    {
      code: "SOLVENCY_RATIO",
      label: "Ratio de solvabilité",
      start: 0.14,
      values: [0.12, 0.11, 0.115],
      zones: ["GREEN", "ORANGE", "ORANGE"],
    },
    {
      code: "LIQUIDITY_RATIO",
      label: "Actifs liquides sur dépôts",
      start: 0.3,
      values: [0.28, 0.27, 0.27],
      zones: ["GREEN", "GREEN", "GREEN"],
    },
  ],
  // F-ST-11 : 100 × (11 − 10) / (14 − 10) = 25
  resilienceScore: 25,
  breachYear: null,
  yearsBeforeBreach: null,
  worstZone: "ORANGE",
};

describe("la barre d'étapes du terminal (EXT-213)", () => {
  it("rend actives, dans l'ordre, la première étape qui manque", () => {
    const empty = {
      hasBanks: false,
      hasScenario: false,
      isRunning: false,
      hasResult: false,
      hasExplanations: false,
    };
    expect(terminalSteps(empty)).toEqual([
      "active",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
    ]);
    expect(terminalSteps({ ...empty, hasBanks: true, hasScenario: true })).toEqual([
      "done",
      "done",
      "active",
      "upcoming",
      "upcoming",
    ]);
    expect(terminalSteps({ ...empty, hasBanks: true, hasScenario: true, hasResult: true })).toEqual(
      ["done", "done", "done", "done", "active"],
    );
    expect(
      terminalSteps({
        hasBanks: true,
        hasScenario: true,
        isRunning: false,
        hasResult: true,
        hasExplanations: true,
      }),
    ).toEqual(["done", "done", "done", "done", "done"]);
  });

  it("pendant le calcul, la simulation est l'étape active, même avec un ancien résultat", () => {
    expect(
      terminalSteps({
        hasBanks: true,
        hasScenario: true,
        isRunning: true,
        hasResult: true,
        hasExplanations: true,
      }),
    ).toEqual(["done", "done", "active", "upcoming", "upcoming"]);
  });
});

describe("les canaux de pertes (EXT-220, F-ST-18)", () => {
  it("les parts font 100 % et les montants redonnent le total, à la main", () => {
    // 900 + 120 + 40 = 1 060 = baisse des fonds propres : la marge ne perd rien
    const breakdown = lossBreakdown(SECTOR);
    expect(breakdown.slices.map((slice) => [slice.code, slice.amount])).toEqual([
      ["CREDIT", 900],
      ["MARKET", 120],
      ["REVENUE", 40],
    ]);
    expect(breakdown.gross).toBe(1060);
    expect(breakdown.net).toBe(1060);
    expect(breakdown.slices.reduce((sum, slice) => sum + slice.share, 0)).toBeCloseTo(1, 10);
    expect(breakdown.slices.reduce((sum, slice) => sum + slice.amount, 0)).toBe(breakdown.gross);
  });

  it("un canal en gain n'a pas de part : pertes moins gains redonnent la baisse des fonds propres", () => {
    // Fonds propres −650 ; crédit 600, marché 100, autres revenus 50 : la marge rapporte 100
    const breakdown = lossBreakdown({
      creditLosses: 600,
      marketLosses: 100,
      revenueLosses: 50,
      equityImpact: -650,
    });
    expect(breakdown.gross).toBe(750);
    expect(breakdown.slices.map((slice) => slice.share)).toEqual([0.8, 100 / 750, 50 / 750]);
    expect(breakdown.offsets).toEqual([{ code: "MARGIN", label: "Marge", amount: -100, share: 0 }]);
    expect(breakdown.gross + present(breakdown.offsets[0]).amount).toBe(breakdown.net);
    expect(breakdown.net).toBe(650);
  });
});

describe("les questions clés (EXT-222, Shapley exact)", () => {
  it("garde les trois chocs qui font le plus baisser la solvabilité ; avec le reste, la somme redonne la variation", () => {
    const contributions = [
      { code: "RATES", label: "Taux", points: -1, shareOfFall: 25 },
      { code: "MARKETS", label: "Marchés", points: 0.5, shareOfFall: null },
      { code: "GDP", label: "Croissance", points: -3, shareOfFall: 75 },
      { code: "FX", label: "Change", points: -0.2, shareOfFall: 5 },
    ];
    const explained = -3.7;

    const { drivers, rest } = keyDrivers(contributions);

    expect(drivers.map((driver) => driver.code)).toEqual(["GDP", "RATES", "FX"]);
    expect(drivers.reduce((sum, driver) => sum + driver.points, 0) + rest).toBeCloseTo(
      explained,
      10,
    );
    expect(rest).toBe(0.5);
  });
});

describe("un groupe n'est jamais présenté comme une banque (EXT-221)", () => {
  it("reconnaît un groupe à son code ou au nombre de banques de son nom", () => {
    expect(isBankGroup(SECTOR)).toBe(true);
    expect(
      isBankGroup({
        bankCode: "TN-ISLAMIC-PUBLISHED",
        bankName: "Banques islamiques tunisiennes (3)",
      }),
    ).toBe(true);
    expect(isBankGroup(RESISTING)).toBe(false);
  });

  it("la comparaison nomme le groupe « Groupe », garde la vraie banque, et lit le plus bas du verdict", () => {
    const bars = comparisonBars({ ...FULL_RUN, banks: [SECTOR, RESISTING] }, "ALL");
    expect(bars.map((bar) => [bar.label, bar.isGroup])).toEqual([
      ["Groupe conv. (19)", true],
      ["BIAT", false],
    ]);
    expect(bars[1]).toMatchObject({ initial: 0.14, stressed: 0.11 });
    expect(comparisonBars({ ...FULL_RUN, banks: [SECTOR, RESISTING] }, "ISLAMIC")).toEqual([]);
  });
});

describe("verdict, score et marge ne se contredisent pas (EXT-218, F-ST-11)", () => {
  it("une banque qui franchit le minimum est « Fragile », score 0, marge négative", () => {
    const figures = keyFigures(SECTOR, FAKE_STRESS_GUIDE.indicators);
    const solvency = figures.find((figure) => figure.code === "SOLVENCY_RATIO");
    expect(verdictOf(SECTOR, figures)).toBe("FRAGILE");
    expect(SECTOR.resilienceScore).toBe(0);
    expect(marginToThreshold(present(solvency).worst, present(solvency).threshold)).toBeLessThan(0);
  });

  it("une banque qui « Résiste » garde une marge positive et un score au-dessus de 0", () => {
    const figures = keyFigures(RESISTING, FAKE_STRESS_GUIDE.indicators);
    const solvency = figures.find((figure) => figure.code === "SOLVENCY_RATIO");
    expect(verdictOf(RESISTING, figures)).toBe("RESISTS");
    expect(RESISTING.resilienceScore).toBeGreaterThan(0);
    // 11 % − 10 % = +1,0 point
    expect(marginToThreshold(present(solvency).worst, present(solvency).threshold)).toBeCloseTo(
      0.01,
      10,
    );
  });

  it("donne la valeur finale et le plus bas d'un indicateur", () => {
    expect(finalAndWorst(RESISTING, "SOLVENCY_RATIO")).toEqual({ final: 0.115, worst: 0.11 });
    expect(finalAndWorst(RESISTING, "NPL_RATIO")).toBeNull();
  });
});

describe("relancer avec ces paramètres (EXT-223)", () => {
  it("met les banques, les scénarios combinés et la sévérité dans l'adresse, et les relit", () => {
    const path = relaunchPath({
      banks: [SECTOR, RESISTING],
      scenarioCode: "RATES+SIMULTANEOUS",
      severity: "SEVERE",
    });
    expect(path).toBe(
      "/stress-testing?banques=CONVENTIONAL-SECTOR%2CTN-BIAT&scenarios=RATES%2CSIMULTANEOUS&severite=SEVERE",
    );
    expect(relaunchStart(new URL(path, "https://floorlight.test").searchParams)).toEqual({
      banks: ["CONVENTIONAL-SECTOR", "TN-BIAT"],
      scenarios: ["RATES", "SIMULTANEOUS"],
      severity: "SEVERE",
    });
    expect(relaunchStart(new URLSearchParams("severite=EXTREME"))).toEqual({
      banks: null,
      scenarios: null,
      severity: null,
    });
  });
});
