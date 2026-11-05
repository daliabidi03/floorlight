import { formatNumber } from "@/shared/i18n/format";
import type {
  AnalysedArticleResponseLabel,
  SentimentDayResponse,
} from "@/shared/lib/api/generated/ai-service";

export const SENTIMENT_LABELS: Record<AnalysedArticleResponseLabel, string> = {
  positive: "Positif",
  neutral: "Neutre",
  negative: "Négatif",
};

const SCORE_DIGITS = 2;
/** En dessous, la moyenne des titres ne penche d'aucun côté. */
const NEUTRAL_LIMIT = 0.1;

/** Un score : signé, sauf s'il s'arrondit à zéro (jamais « -0,00 »). */
export function formatSentiment(score: number): string {
  const rounded = Number(score.toFixed(SCORE_DIGITS));
  const text = formatNumber(String(Math.abs(rounded)), SCORE_DIGITS);
  return rounded > 0 ? `+${text}` : rounded < 0 ? `-${text}` : text;
}

/** Un jour de l'axe : « 20/10 », assez court pour ne pas chevaucher ses voisins. */
export function formatAxisDay(day: string): string {
  const [, month, dayOfMonth] = day.split("-");
  return `${dayOfMonth ?? ""}/${month ?? ""}`;
}

export function formatArticleCount(count: number): string {
  return formatNumber(String(count), 0);
}

function toneOf(mean: number, isPlural: boolean): string {
  const ending = isPlural ? "s" : "";
  if (mean > NEUTRAL_LIMIT) {
    return `plutôt positif${ending}`;
  }
  return mean < -NEUTRAL_LIMIT ? `plutôt négatif${ending}` : `plutôt neutre${ending}`;
}

/** Ce que disent les titres de la période, en une phrase, avec le poids de l'échantillon. */
export function sentimentSummary(days: SentimentDayResponse[]): string {
  const articles = days.reduce((sum, day) => sum + day.articles, 0);
  const mean = days.reduce((sum, day) => sum + day.score * day.articles, 0) / articles;
  const isPlural = articles > 1;
  const period = days.length > 1 ? `${String(days.length)} jours` : "1 jour";
  const analysed = isPlural
    ? `${formatArticleCount(articles)} titres analysés sont`
    : "1 titre analysé est";
  return `sur ${period} avec des actualités, ${analysed} ${toneOf(mean, isPlural)} (moyenne ${formatSentiment(mean)}, de -1 à +1).`;
}
