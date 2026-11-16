import { describe, expect, it } from "vitest";

import type {
  BankResultResponse,
  IndicatorGuideResponse,
  StressRunResponse,
} from "@/shared/lib/api/generated/risk-lab";

import { stressReadingOf } from "./analyst-dashboard";

const GUIDE = [
  { code: "SOLVENCY_RATIO", red: 0.1, orange: 0.12, isLowBad: true, basis: "REGULATORY" },
  { code: "LIQUIDITY_RATIO", red: 1, orange: 1.1, isLowBad: true, basis: "REGULATORY" },
] as IndicatorGuideResponse[];

function bank(code: string, solvency: number[], worstZone: BankResultResponse["worstZone"]) {
  return {
    bankCode: code,
    bankName: `Banque ${code}`,
    indicators: [
      {
        code: "SOLVENCY_RATIO",
        label: "Solvabilité",
        start: solvency[0],
        values: solvency.slice(1),
        zones: solvency.slice(1).map((value) => (value < 0.1 ? "RED" : "GREEN")),
      },
    ],
    breachYear: solvency.some((value) => value < 0.1) ? 2027 : null,
    worstZone,
  } as BankResultResponse;
}

describe("le dernier stress test de l'analyste (EXT-127)", () => {
  it("donne le feu, les banques fragiles et celles sous le seuil de solvabilité", () => {
    const run = {
      banks: [
        bank("A", [0.14, 0.12, 0.11], "ORANGE"),
        bank("B", [0.12, 0.095, 0.08], "RED"),
        bank("C", [0.11, 0.098, 0.099], "RED"),
      ],
    } as StressRunResponse;

    const reading = stressReadingOf(run, GUIDE);

    expect(reading.light).toBe("RED");
    expect(reading.fragileCount).toBe(2);
    expect(reading.solvencyThreshold).toBe(0.1);
    // B descend à 8 %, C à 9,8 % : la plus basse d'abord
    expect(reading.belowSolvency.map((item) => item.bankCode)).toEqual(["B", "C"]);
  });

  it("reste vert quand chaque banque tient", () => {
    const run = { banks: [bank("A", [0.14, 0.13, 0.12], "GREEN")] } as StressRunResponse;

    const reading = stressReadingOf(run, GUIDE);

    expect(reading.light).toBe("GREEN");
    expect(reading.fragileCount).toBe(0);
    expect(reading.belowSolvency).toEqual([]);
  });
});
