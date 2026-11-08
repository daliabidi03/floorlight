import { describe, expect, it } from "vitest";

import { FAKE_TEMPLATES } from "@/test/fake-strategies";

import {
  backtestSchema,
  choiceOf,
  defaultChoices,
  defaultPeriod,
  firstDuplicate,
  toBacktestRequest,
} from "./backtest-form";

const VALUES = {
  symbol: "KO",
  firstDay: "2021-10-26",
  lastDay: "2026-10-26",
  initialCapital: "10 000,50",
  stopLoss: "",
  takeProfit: "",
  strategies: [{ source: "library" as const, templateId: "buy-and-hold", parameters: {} }],
};

describe("formulaire du backtest", () => {
  it("propose les 5 dernières années, ou tout l'historique s'il est plus court", () => {
    expect(
      defaultPeriod({
        symbol: "KO",
        firstDay: "2007-01-03",
        lastDay: "2026-10-26",
        sessions: 4987,
        isSynthetic: false,
      }),
    ).toEqual({
      firstDay: "2021-10-26",
      lastDay: "2026-10-26",
    });
    expect(
      defaultPeriod({
        symbol: "NEW",
        firstDay: "2025-03-03",
        lastDay: "2026-10-26",
        sessions: 420,
        isSynthetic: true,
      }),
    ).toEqual({
      firstDay: "2025-03-03",
      lastDay: "2026-10-26",
    });
  });

  it("compare d'emblée quatre stratégies, la référence en premier, avec leurs valeurs par défaut", () => {
    expect(defaultChoices(FAKE_TEMPLATES)).toEqual([
      { source: "library", templateId: "buy-and-hold", parameters: {} },
      {
        source: "library",
        templateId: "moving-average-crossover",
        parameters: { fast: 20, slow: 50 },
      },
      {
        source: "library",
        templateId: "rsi-reversal",
        parameters: { period: 14, oversold: 30, overbought: 70 },
      },
      { source: "library", templateId: "momentum", parameters: { period: 60 } },
    ]);
  });

  it("accepte un montant écrit à la française et l'envoie en décimal", () => {
    expect(backtestSchema.safeParse(VALUES).success).toBe(true);
    expect(toBacktestRequest(VALUES).initialCapital).toBe("10000.50");
  });

  it("envoie les protections communes en fraction du prix d'entrée, et rien si elles sont vides", () => {
    expect(toBacktestRequest({ ...VALUES, stopLoss: "5", takeProfit: "12,5" })).toMatchObject({
      stopLoss: "0.05",
      takeProfit: "0.125",
    });
    expect(toBacktestRequest(VALUES)).not.toHaveProperty("stopLoss");
    expect(
      backtestSchema
        .safeParse({ ...VALUES, stopLoss: "0,2" })
        .error?.issues.map((issue) => issue.message),
    ).toEqual(["De 0,5 à 90 %, ou vide pour aucune protection commune."]);
  });

  it("refuse un capital hors bornes, au-delà du centime, ou une période de moins d'un mois", () => {
    const problems = (changes: object) =>
      backtestSchema
        .safeParse({ ...VALUES, ...changes })
        .error?.issues.map((issue) => issue.message);

    expect(problems({ initialCapital: "99" })).toEqual(["De 100 à 100 000 000."]);
    expect(problems({ initialCapital: "1000,505" })).toEqual([
      "Indiquez un montant en chiffres, au centime près.",
    ]);
    expect(problems({ lastDay: "2021-11-10" })).toEqual([
      "La période doit couvrir au moins un mois.",
    ]);
    expect(problems({ strategies: [] })).toEqual(["Ajoutez au moins une stratégie."]);
  });
});

describe("stratégies sans doublon (EXT-32)", () => {
  const crossover = FAKE_TEMPLATES.find((template) => template.id === "moving-average-crossover");
  if (crossover === undefined) {
    throw new Error("modèle absent");
  }
  const byDefault = choiceOf(crossover);
  const tuned = { ...byDefault, parameters: { ...byDefault.parameters, fast: 10 } };

  it("deux copies aux mêmes réglages sont un doublon, d'autres réglages non", () => {
    expect(firstDuplicate([byDefault, tuned, { ...byDefault }])).toEqual([1, 3]);
    expect(firstDuplicate([byDefault, tuned])).toBeNull();
  });

  it("le formulaire refuse un doublon, avec les rangs à corriger", () => {
    const result = backtestSchema.safeParse({
      ...VALUES,
      strategies: [byDefault, { ...byDefault }],
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toContain(
      "Les stratégies 1 et 2 sont identiques : changez les paramètres de l'une, ou retirez-la.",
    );
  });
});
