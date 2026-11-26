import { describe, expect, it } from "vitest";

import { fakeAgentRun, fakeAgentRunSummary } from "@/test/fake-agent";
import { fakePredictionAnalysis } from "@/test/fake-ai";

import type { AnalysisEntry } from "./analysis-index";
import { entryKeyOf, instrumentPageOf, originOf, previewGroups } from "./analysis-preview";

function entry(overrides: Partial<AnalysisEntry>): AnalysisEntry {
  return {
    id: "a1",
    type: "BACKTEST",
    title: "Analyse",
    instrument: "KO",
    status: "DONE",
    at: "2026-11-01T10:00:00Z",
    isSynthetic: false,
    detail: null,
    reopen: { kind: "none" },
    record: { kind: "backtest", id: "a1" },
    ...overrides,
  };
}

describe("aperçu d'une analyse (EXT-234)", () => {
  it("distingue l'IA, le manuel et l'automatique, sans badge pour un calcul inconnu", () => {
    expect(originOf("PREDICTION")).toBe("AI");
    expect(originOf("AGENT")).toBe("AI");
    expect(originOf("BACKTEST")).toBe("MANUAL");
    expect(originOf("STRESS_TEST")).toBe("MANUAL");
    expect(originOf("WEEKLY_REPORT")).toBe("AUTOMATIC");
    expect(originOf("OTHER")).toBeNull();
  });

  it("donne la fiche d'un seul instrument coté, jamais celle d'une paire", () => {
    expect(instrumentPageOf(entry({ type: "BACKTEST", instrument: "KO" }))).toBe("KO");
    expect(instrumentPageOf(entry({ type: "PAIRS", instrument: "KO / PEP" }))).toBeNull();
    expect(instrumentPageOf(entry({ type: "STRESS_TEST", instrument: null }))).toBeNull();
  });

  it("garde une clé unique par type", () => {
    expect(entryKeyOf(entry({ type: "AGENT", id: "x" }))).toBe("AGENT-x");
  });

  it("lit les chiffres de l'agent dans son résumé, sans en calculer", () => {
    const run = fakeAgentRunSummary(fakeAgentRun());
    const groups = previewGroups(entry({ type: "AGENT", id: run.id }), { agentRuns: [run] });
    expect(groups.map((group) => group.title)).toEqual(["Réglages", "Rendement sur le test"]);
    expect(groups[1]?.figures).toHaveLength(run.comparison.length);
  });

  it("met le résultat d'une prédiction en tête, avant le cours au moment de l'analyse (EXT-241, partie D)", () => {
    const analysis = fakePredictionAnalysis({ id: "p1" });
    const groups = previewGroups(entry({ type: "PREDICTION", id: "p1" }), {
      predictions: [analysis],
    });
    // Le premier groupe est écrit en grands chiffres : c'est le résultat de l'analyse
    expect(groups.map((group) => group.title)).toEqual([
      "Prévision",
      "Au moment de l'analyse",
      "Modèle",
    ]);
  });

  it("n'invente rien quand le résumé manque ou ne porte pas de chiffre", () => {
    expect(previewGroups(entry({ type: "BACKTEST", id: "inconnu" }), { backtests: [] })).toEqual(
      [],
    );
    expect(previewGroups(entry({ type: "STRESS_TEST" }), {})).toEqual([]);
  });
});
