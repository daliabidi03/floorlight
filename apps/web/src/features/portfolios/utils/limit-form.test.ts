import { describe, expect, it } from "vitest";

import { limitProblems, limitsRequest, rowsOf } from "./limit-form";

describe("formulaire des limites de risque (RSK-03)", () => {
  it("présente les règles générales dans l'ordre et les exceptions à part, en pourcentage", () => {
    const { general, exceptions } = rowsOf([
      {
        kind: "MAX_DAILY_VAR",
        target: null,
        threshold: "0.025",
        severity: "WARN",
        isPlatformDefault: false,
      },
      {
        kind: "MAX_POSITION_WEIGHT",
        target: null,
        threshold: "0.4000",
        severity: "BLOCK",
        isPlatformDefault: true,
      },
      {
        kind: "MAX_POSITION_WEIGHT",
        target: "KO",
        threshold: "0.6",
        severity: "BLOCK",
        isPlatformDefault: false,
      },
    ]);

    expect(general.map((row) => [row.kind, row.percent])).toEqual([
      ["MAX_POSITION_WEIGHT", "40"],
      ["MAX_DAILY_VAR", "2,5"],
    ]);
    expect(exceptions).toEqual([
      { kind: "MAX_POSITION_WEIGHT", target: "KO", percent: "60", severity: "BLOCK" },
    ]);
  });

  it("envoie des parts décimales et une cible en majuscules", () => {
    expect(
      limitsRequest([
        { kind: "MAX_POSITION_WEIGHT", target: "", percent: "40", severity: "BLOCK" },
        { kind: "MAX_CURRENCY_WEIGHT", target: " eur ", percent: "12,5", severity: "WARN" },
      ]),
    ).toEqual({
      rules: [
        { kind: "MAX_POSITION_WEIGHT", target: null, threshold: "0.4", severity: "BLOCK" },
        { kind: "MAX_CURRENCY_WEIGHT", target: "EUR", threshold: "0.125", severity: "WARN" },
      ],
    });
  });

  it("refuse une part hors limites et une limite donnée deux fois", () => {
    expect(
      limitProblems([
        { kind: "MAX_POSITION_WEIGHT", target: "", percent: "150", severity: "BLOCK" },
        { kind: "MAX_POSITION_WEIGHT", target: "KO", percent: "60", severity: "BLOCK" },
        { kind: "MAX_POSITION_WEIGHT", target: "ko", percent: "70", severity: "WARN" },
      ]),
    ).toEqual({ 0: "Une part de 0,01 à 100 %.", 2: "Cette limite est déjà donnée plus haut." });
  });
});
