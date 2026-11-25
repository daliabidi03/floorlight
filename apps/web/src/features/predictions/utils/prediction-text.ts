import type {
  AlgorithmScoresResponse,
  FeatureContributionResponseUnit,
  TrendModelResponse,
  TrendPredictionResponse,
  TrendPredictionResponseDirection,
} from "@/shared/lib/api/generated/ai-service";
import { formatNumber, formatPercent, formatPoints, formatRate } from "@/shared/i18n/format";

import { formatSentiment } from "./sentiment-text";

export const DIRECTION_LABELS: Record<TrendPredictionResponseDirection, string> = {
  UP: "Hausse prévue",
  DOWN: "Baisse prévue",
  FLAT: "Pas de sens net",
};

const BASELINE = "NAIVE";
const WITH_SENTIMENT = "XGBOOST_SENTIMENT";
const ERROR_DIGITS = 2;
const DIRECTION_DIGITS = 1;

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
    case "SCORE":
      return formatSentiment(value);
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

/** Une part écrite « sur 100 » : « 69 fois sur 100 », plus parlant qu'un pourcentage pour un débutant. */
const PER_HUNDRED = 100;

/**
 * Le nom de l'intervalle d'une prévision (AUD-18) : la part des séances de test où la vraie
 * variation y est tombée, puis le niveau visé. Les erreurs passées sous-estiment celles d'un marché
 * plus agité : un intervalle visé à 80 % a couvert 69 % des cas ; l'écran dit la mesure, pas la cible.
 */
export function intervalLabelOf(prediction: TrendPredictionResponse): string {
  const coverage = chosenScores(prediction.model)?.intervalCoverage;
  const target = Math.round(prediction.intervalLevel * PER_HUNDRED);
  return coverage === undefined
    ? `Intervalle : objectif ${String(target)} fois sur 100`
    : `Intervalle : juste ${String(Math.round(coverage * PER_HUNDRED))} fois sur 100 (objectif ${String(target)})`;
}

/** Deux décimales d'abord ; plus, jusqu'à quatre, quand les deux erreurs s'écriraient pareil. */
const MIN_ERROR_DIGITS = 2;
const MAX_ERROR_DIGITS = 4;

/**
 * « erreur moyenne de 2,831 % contre 2,834 % » : assez de décimales pour que les deux erreurs se
 * distinguent ; « à égalité » si elles restent identiques à quatre décimales.
 */
function errorComparison(modelError: number, baselineError: number): string {
  for (let digits = MIN_ERROR_DIGITS; digits <= MAX_ERROR_DIGITS; digits += 1) {
    const model = formatRate(modelError, digits);
    const baseline = formatRate(baselineError, digits);
    if (model !== baseline) {
      return `erreur moyenne de ${model} contre ${baseline}`;
    }
  }
  return `erreur moyenne à égalité (${formatRate(modelError, MAX_ERROR_DIGITS)})`;
}

/** « XGBoost fait mieux que la référence naïve : erreur moyenne de 1,92 % contre 2,10 %. » */
export function verdictOf(model: TrendModelResponse): { beats: boolean; text: string } | null {
  const chosen = chosenScores(model);
  const baseline = baselineScores(model);
  if (chosen === undefined || baseline === undefined) {
    return null;
  }
  const errors = errorComparison(chosen.meanAbsoluteError, baseline.meanAbsoluteError);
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

/**
 * La comparaison « avec / sans sentiment » (IA-SNT-03, F-AI-13), sur les seules séances testées
 * qui avaient des titres. Rien sur une version d'avant la tranche 7c, qui n'a pas ce modèle.
 */
export function sentimentComparisonText(model: TrendModelResponse): string | null {
  if (!model.scores.some((scores) => scores.algorithm === WITH_SENTIMENT)) {
    return null;
  }
  const comparison = model.sentimentComparison;
  if (comparison === null || comparison === undefined) {
    return "Avec ou sans sentiment : pas de comparaison pour l'instant, aucune séance testée n'avait de titre analysé.";
  }
  const sessions = comparison.sessions > 1 ? `${String(comparison.sessions)} séances` : "1 séance";
  const errors = `erreur moyenne de ${formatRate(comparison.errorWith, ERROR_DIGITS)} avec, ${formatRate(comparison.errorWithout, ERROR_DIGITS)} sans`;
  const directions = `bonne direction ${formatRate(comparison.directionWith, DIRECTION_DIGITS)} avec, ${formatRate(comparison.directionWithout, DIRECTION_DIGITS)} sans`;
  const verdict = !comparison.isConclusive
    ? `Trop tôt pour conclure : le modèle testé n'a appris que sur ${String(comparison.trainingSessions)} ${comparison.trainingSessions > 1 ? "séances" : "séance"} avec des titres.`
    : comparison.errorWith < comparison.errorWithout
      ? "Le sentiment réduit l'erreur."
      : "Le sentiment ne réduit pas l'erreur.";
  return `Avec ou sans sentiment, sur ${sessions} avec des titres : ${errors} ; ${directions}. ${verdict}`;
}
