import { describe, expect, it } from "vitest";

import { groupLimits, limitProblems, limitsRequest, rowsOf } from "./limit-form";

const PLATFORM_RULES = [
  {
    kind: "MAX_POSITION_WEIGHT" as const,
    target: null,
    threshold: "0.40",
    severity: "WARN" as const,
    isPlatformDefault: true,
  },
  {
    kind: "MAX_POSITION_WEIGHT" as const,
    target: null,
    threshold: "0.60",
    severity: "BLOCK" as const,
    isPlatformDefault: true,
  },
  {
    kind: "MAX_DAILY_VAR" as const,
    target: null,
    threshold: "0.025",
    severity: "WARN" as const,
    isPlatformDefault: false,
  },
  {
    kind: "MAX_POSITION_WEIGHT" as const,
    target: "KO",
    threshold: "0.7",
    severity: "BLOCK" as const,
    isPlatformDefault: false,
  },
];

describe("formulaire des limites de risque à deux seuils (RSK-03, ADR-012 D21)", () => {
  it("regroupe l'avertissement et le blocage d'une même limite", () => {
    const groups = groupLimits(PLATFORM_RULES);

    expect(
      groups.map((group) => [
        group.kind,
        group.target,
        group.warning?.threshold ?? null,
        group.blocking?.threshold ?? null,
      ]),
    ).toEqual([
      ["MAX_POSITION_WEIGHT", null, "0.40", "0.60"],
      ["MAX_DAILY_VAR", null, "0.025", null],
      ["MAX_POSITION_WEIGHT", "KO", null, "0.7"],
    ]);
  });

  it("présente les règles générales dans l'ordre et les exceptions à part, en pourcentage", () => {
    const { general, exceptions } = rowsOf(PLATFORM_RULES);

    expect(general).toEqual([
      { kind: "MAX_POSITION_WEIGHT", target: "", warningPercent: "40", blockingPercent: "60" },
      { kind: "MAX_DAILY_VAR", target: "", warningPercent: "2,5", blockingPercent: "" },
    ]);
    expect(exceptions).toEqual([
      { kind: "MAX_POSITION_WEIGHT", target: "KO", warningPercent: "", blockingPercent: "70" },
    ]);
  });

  it("envoie l'avertissement puis le blocage, en parts décimales et cible en majuscules", () => {
    expect(
      limitsRequest([
        { kind: "MAX_POSITION_WEIGHT", target: "", warningPercent: "40", blockingPercent: "60" },
        {
          kind: "MAX_CURRENCY_WEIGHT",
          target: " eur ",
          warningPercent: "12,5",
          blockingPercent: "",
        },
      ]),
    ).toEqual({
      rules: [
        { kind: "MAX_POSITION_WEIGHT", target: null, threshold: "0.4", severity: "WARN" },
        { kind: "MAX_POSITION_WEIGHT", target: null, threshold: "0.6", severity: "BLOCK" },
        { kind: "MAX_CURRENCY_WEIGHT", target: "EUR", threshold: "0.125", severity: "WARN" },
      ],
    });
  });

  it("refuse une part hors limites, des seuils inversés, une ligne vide et un doublon", () => {
    expect(
      limitProblems([
        { kind: "MAX_POSITION_WEIGHT", target: "", warningPercent: "40", blockingPercent: "150" },
        { kind: "MAX_ASSET_CLASS_WEIGHT", target: "", warningPercent: "80", blockingPercent: "70" },
        { kind: "MAX_DAILY_VAR", target: "", warningPercent: "", blockingPercent: "" },
        { kind: "MAX_POSITION_WEIGHT", target: "KO", warningPercent: "", blockingPercent: "60" },
        { kind: "MAX_POSITION_WEIGHT", target: "ko", warningPercent: "50", blockingPercent: "" },
      ]),
    ).toEqual({
      0: { blocking: "Une part de 0,01 à 100 %." },
      1: { blocking: "Le blocage doit être plus haut que l'avertissement." },
      2: { warning: "Donnez au moins un seuil : avertissement ou blocage." },
      4: { warning: "Cette limite est déjà donnée plus haut." },
    });
  });
});
