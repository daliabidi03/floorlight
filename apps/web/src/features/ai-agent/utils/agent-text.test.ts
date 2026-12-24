import { describe, expect, it } from "vitest";

import type { ComparisonResponse, DecisionResponse } from "@/shared/lib/api/generated/ai-service";

import {
  beatsReferences,
  comparisonTakeaway,
  journalRows,
  positionChanges,
  reviewSummary,
  sessionsText,
  contradictsRegimeRule,
  noTradeReason,
} from "./agent-text";

const normalized = (text: string | null) => text?.replace(/[\u202f\u00a0]/g, " ");

function line(code: string, label: string, totalReturn: number, maxDrawdown: number) {
  return { code, label, totalReturn, maxDrawdown } as ComparisonResponse;
}

describe("à retenir de l'agent", () => {
  it("compare l'agent à la meilleure référence, rendement et risque compris", () => {
    const text = comparisonTakeaway([
      line("AGENT", "Agent PPO", 0.08, 0.05),
      line("BUY_AND_HOLD", "Achat conservé", 0.12, 0.2),
      line("CROSSOVER", "Croisement de moyennes", 0.03, 0.1),
    ]);

    expect(normalized(text)).toBe(
      "L'agent fait moins bien qu'acheter et garder (+8,0 % contre +12,0 %), avec une baisse maximale plus faible.",
    );
  });

  it("dit aussi quand l'agent gagne sans réduire le risque", () => {
    const text = comparisonTakeaway([
      line("AGENT", "Agent DQN", 0.2, 0.3),
      line("BUY_AND_HOLD", "Achat conservé", 0.12, 0.2),
    ]);

    expect(normalized(text)).toBe(
      "L'agent fait mieux qu'acheter et garder (+20,0 % contre +12,0 %), sans moins de risque.",
    );
  });

  it("ne dit rien sans référence", () => {
    expect(comparisonTakeaway([line("AGENT", "Agent PPO", 0.1, 0.1)])).toBeNull();
  });
});

describe("verdict face aux références (EXT-233)", () => {
  it("dit que l'agent ne bat pas sa référence quand une seule fait mieux, comme « À retenir »", () => {
    const comparison = [
      line("AGENT", "Agent PPO", 0.08, 0.05),
      line("BUY_AND_HOLD", "Achat conservé", 0.12, 0.2),
      line("CROSSOVER", "Croisement de moyennes", 0.03, 0.1),
    ];
    expect(beatsReferences(comparison)).toBe(false);
    expect(comparisonTakeaway(comparison)).toMatch(/^L'agent fait moins bien/);
  });

  it("dit qu'il les bat quand il fait au moins aussi bien que la meilleure", () => {
    const comparison = [
      line("AGENT", "Agent DQN", 0.12, 0.3),
      line("BUY_AND_HOLD", "Achat conservé", 0.12, 0.2),
    ];
    expect(beatsReferences(comparison)).toBe(true);
    expect(comparisonTakeaway(comparison)).toMatch(/^L'agent fait mieux/);
  });

  it("ne dit pas qu'il les bat sans référence", () => {
    expect(beatsReferences([line("AGENT", "Agent PPO", 0.1, 0.1)])).toBe(false);
  });
});

describe("avis sur les décisions", () => {
  const decision = (review: DecisionResponse["review"]) => ({ review }) as DecisionResponse;

  it("ne dit rien tant qu'aucune décision n'est jugée", () => {
    expect(reviewSummary([decision(null)])).toBeNull();
  });

  it("compte les décisions jugées et celles où l'on est d'accord", () => {
    expect(reviewSummary([decision("AGREE"), decision("DISAGREE"), decision(null)])).toBe(
      "Vous êtes d'accord avec 1 décision sur 2 jugées.",
    );
  });
});

it("accorde les séances", () => {
  expect([sessionsText(1), sessionsText(120)]).toEqual(["1 séance", "120 séances"]);
});

describe("lignes du journal", () => {
  const day = (date: string, isInvested: boolean) =>
    ({ day: date, isInvested }) as DecisionResponse;
  const decisions = [
    day("2026-01-02", true),
    day("2026-01-03", true),
    day("2026-01-04", false),
    day("2026-01-05", false),
  ];

  it("montre le plus récent d'abord, sans les séances où la position ne change pas", () => {
    expect(journalRows(decisions, "changes").map((row) => row.day)).toEqual([
      "2026-01-04",
      "2026-01-02",
    ]);
  });

  it("garde toutes les séances à la demande", () => {
    expect(journalRows(decisions, "all")).toHaveLength(4);
  });

  it("donne les changements de position dans l'ordre, pour les repères du graphique (EXT-233)", () => {
    expect(positionChanges(decisions).map((row) => row.day)).toEqual(["2026-01-02", "2026-01-04"]);
  });
});

describe("la règle prudente d'un régime face à ce que l'agent a fait (EXT-236-R2)", () => {
  it("en baisse, rester investi plus de la moitié des séances contredit « alléger »", () => {
    expect(contradictsRegimeRule("CALM_FALL", 1)).toBe(true);
    expect(contradictsRegimeRule("AGITATED_FALL", 0.6)).toBe(true);
    expect(contradictsRegimeRule("CALM_FALL", 0.5)).toBe(false);
    expect(contradictsRegimeRule("AGITATED_FALL", 0)).toBe(false);
  });

  it("en hausse, être investi moins de la moitié des séances contredit « rester investi »", () => {
    expect(contradictsRegimeRule("CALM_RISE", 0.33)).toBe(true);
    expect(contradictsRegimeRule("AGITATED_RISE", 0.2)).toBe(true);
    expect(contradictsRegimeRule("CALM_RISE", 0.5)).toBe(false);
    expect(contradictsRegimeRule("AGITATED_RISE", 1)).toBe(false);
  });
});

describe("noTradeReason", () => {
  const idle = {
    code: "AGENT",
    label: "Agent PPO",
    totalReturn: 0,
    annualVolatility: 0,
    sharpe: 0,
    maxDrawdown: 0,
    trades: 0,
    exposure: 0,
  };

  it("explique un agent resté en liquidités", () => {
    expect(noTradeReason([idle])).toMatch(/n'a rien acheté/);
  });

  it("se tait quand l'agent a investi", () => {
    expect(noTradeReason([{ ...idle, trades: 3 }])).toBeNull();
  });
});
