import { describe, expect, it } from "vitest";

import type { TrendModelResponse } from "@/shared/lib/api/generated/ai-service";
import { fakeTrendModel } from "@/test/fake-ai";

import { formatFeatureValue, sentimentComparisonText, verdictOf } from "./prediction-text";

const WITH_SENTIMENT: TrendModelResponse["scores"][number] = {
  algorithm: "XGBOOST_SENTIMENT",
  label: "XGBoost avec sentiment",
  meanAbsoluteError: 0.03,
  directionAccuracy: 0.55,
  intervalCoverage: 0.8,
  predictions: 900,
  isBaseline: false,
  beatsBaseline: true,
};

const COMPARISON = {
  sessions: 40,
  trainingSessions: 90,
  errorWith: 0.031,
  errorWithout: 0.0325,
  directionWith: 0.55,
  directionWithout: 0.5,
  isConclusive: true,
};

function modelWith(sentimentComparison: TrendModelResponse["sentimentComparison"]) {
  const model = fakeTrendModel();
  return { ...model, scores: [...model.scores, WITH_SENTIMENT], sentimentComparison };
}

describe("comparaison avec ou sans sentiment (IA-SNT-03)", () => {
  it("donne les deux mesures et dit si le sentiment réduit l'erreur", () => {
    // Les espaces insécables du format français deviennent de simples espaces pour la lecture
    expect(sentimentComparisonText(modelWith(COMPARISON))?.replace(/\s/gu, " ")).toBe(
      "Avec ou sans sentiment, sur 40 séances avec des titres : erreur moyenne de 3,10 % avec, 3,25 % sans ; bonne direction 55,0 % avec, 50,0 % sans. Le sentiment réduit l'erreur.",
    );
  });

  it("dit quand le sentiment ne réduit pas l'erreur", () => {
    expect(
      sentimentComparisonText(modelWith({ ...COMPARISON, errorWith: 0.033, errorWithout: 0.033 })),
    ).toContain("Le sentiment ne réduit pas l'erreur.");
  });

  it("ne conclut pas tant que le modèle a trop peu appris sur le sentiment", () => {
    const text = sentimentComparisonText(
      modelWith({ ...COMPARISON, sessions: 1, trainingSessions: 12, isConclusive: false }),
    );

    expect(text).toContain("sur 1 séance avec des titres");
    expect(text).toContain(
      "Trop tôt pour conclure : le modèle testé n'a appris que sur 12 séances avec des titres.",
    );
  });

  it("dit qu'aucune séance testée n'avait de titre", () => {
    expect(sentimentComparisonText(modelWith(null))).toContain("aucune séance testée");
  });

  it("ne dit rien sur une version d'avant le sentiment", () => {
    expect(sentimentComparisonText(fakeTrendModel())).toBeNull();
  });

  it("écrit un sentiment avec son signe", () => {
    expect(formatFeatureValue(0.254, "SCORE")).toBe("+0,25");
  });
});

describe("verdict du modèle face à la référence naïve (IA-PRD-01)", () => {
  function modelWithErrors(chosenError: number, baselineError: number, beats: boolean) {
    const model = fakeTrendModel();
    return {
      ...model,
      scores: model.scores.map((scores) =>
        scores.algorithm === model.chosenAlgorithm
          ? { ...scores, meanAbsoluteError: chosenError, beatsBaseline: beats }
          : scores.isBaseline
            ? { ...scores, meanAbsoluteError: baselineError }
            : scores,
      ),
    };
  }

  it("donne assez de décimales pour que les deux erreurs se distinguent", () => {
    // Relevé le 09/11/2026 : « erreur moyenne de 2,83 % contre 2,83 % » paraissait contradictoire
    const text = verdictOf(modelWithErrors(0.028309, 0.028341, true))?.text.replace(/\s/gu, " ");
    expect(text).toContain("erreur moyenne de 2,831 % contre 2,834 %");
  });

  it("dit « à égalité » quand les erreurs ne se distinguent pas, même à quatre décimales", () => {
    const text = verdictOf(modelWithErrors(0.0283411, 0.0283412, false))?.text.replace(/\s/gu, " ");
    expect(text).toContain("erreur moyenne à égalité (2,8341 %)");
  });

  it("garde deux décimales quand elles suffisent", () => {
    const text = verdictOf(modelWithErrors(0.0192, 0.021, true))?.text.replace(/\s/gu, " ");
    expect(text).toContain("erreur moyenne de 1,92 % contre 2,10 %");
  });
});
