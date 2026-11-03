import type {
  AlgorithmScoresResponse,
  FeatureContributionResponseUnit,
  TrendModelResponse,
  TrendPredictionResponse,
  TrendPredictionResponseDirection,
} from "@/shared/lib/api/generated/ai-service";
import { formatNumber, formatPercent, formatPoints, formatRate } from "@/shared/i18n/format";

export const DIRECTION_LABELS: Record<TrendPredictionResponseDirection, string> = {
  UP: "Hausse prévue",
  DOWN: "Baisse prévue",
  FLAT: "Pas de sens net",
};

const BASELINE = "NAIVE";

/** Valeur d'une variable, selon son unité : « +1,25 % », « 1,10 % », « 54,2 », « 1,35 × ». */
export function formatFeatureValue(value: number, unit: FeatureContributionResponseUnit): string {
  switch (unit) {
    case "PERCENT":
      return formatPercent(value, 2);
    case "RATE":
      return formatRate(value, 2);
    case "INDEX":
      return formatNumber(value, 1);
    case "MULTIPLE":
      return `${formatNumber(value, 2)} ×`;
  }
}

/**
 * Une contribution, une valeur de base ou une prévision du modèle (rendement logarithmique), en
 * points de pourcentage signés : 0,0012 → « +0,12 pts ».
 */
export function formatModelOutput(value: number): string {
  return formatPoints(value, 2);
}

export function baselineScores(model: TrendModelResponse): AlgorithmScoresResponse | undefined {
  return model.scores.find((scores) => scores.algorithm === BASELINE);
}

export function chosenScores(model: TrendModelResponse): AlgorithmScoresResponse | undefined {
  return model.scores.find((scores) => scores.algorithm === model.chosenAlgorithm);
}

/** « XGBoost fait mieux que la référence naïve : erreur moyenne de 1,92 % contre 2,10 %. » */
export function verdictOf(model: TrendModelResponse): { beats: boolean; text: string } | null {
  const chosen = chosenScores(model);
  const baseline = baselineScores(model);
  if (chosen === undefined || baseline === undefined) {
    return null;
  }
  const errors = `erreur moyenne de ${formatRate(chosen.meanAbsoluteError, 2)} contre ${formatRate(baseline.meanAbsoluteError, 2)}`;
  return chosen.beatsBaseline
    ? { beats: true, text: `${model.chosenLabel} fait mieux que la référence naïve : ${errors}.` }
    : {
        beats: false,
        text: `${model.chosenLabel} ne fait pas mieux que la référence naïve : ${errors}. Lisez cette prévision comme un exercice.`,
      };
}

/** « De −2,10 % à +3,50 % » */
export function intervalText(prediction: TrendPredictionResponse): string {
  return `de ${formatPercent(prediction.lowerChange, 2)} à ${formatPercent(prediction.upperChange, 2)}`;
}
