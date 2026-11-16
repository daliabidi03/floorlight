import { formatRate } from "@/shared/i18n/format";
import type { AssetScoreMeasuresResponse } from "@/shared/lib/api/generated/ai-service";

const LOW_LIMIT = 33;
const HIGH_LIMIT = 67;
const ERROR_DIGITS = 1;

/** Une note se lit dans le panier : un tiers bas, un tiers moyen, un tiers haut. */
export function scoreLevel(score: number): string {
  if (score < LOW_LIMIT) {
    return "plutôt bas";
  }
  return score < HIGH_LIMIT ? "dans la moyenne" : "plutôt haut";
}

function comparison(error: number, baseline: number, beats: boolean): string {
  const errors = `${formatRate(error, ERROR_DIGITS)} d'erreur contre ${formatRate(baseline, ERROR_DIGITS)}`;
  return `${beats ? "est" : "n'est pas"} meilleur que sa référence (${errors})`;
}

/** Ce que valent les deux modèles face à leurs références, dit sans détour (CLAUDE.md §10). */
export function baselineSentence(scores: AssetScoreMeasuresResponse): {
  beatsBoth: boolean;
  text: string;
} {
  const risk = comparison(scores.riskError, scores.riskBaselineError, scores.riskBeatsBaseline);
  const performance = comparison(
    scores.returnError,
    scores.returnBaselineError,
    scores.returnBeatsBaseline,
  );
  return {
    beatsBoth: scores.riskBeatsBaseline && scores.returnBeatsBaseline,
    text: `Hors échantillon, le modèle de risque ${risk} ; celui du rendement ${performance}.`,
  };
}

/** Un modèle face à sa référence, en une ligne courte : « Risque 6,2 % d'erreur, contre 7,1 % ». */
export interface BaselineLine {
  label: string;
  /** L'erreur hors échantillon du modèle, écrite (« 6,2 % »). */
  error: string;
  /** Celle de sa référence. */
  baseline: string;
  beats: boolean;
}

/** Les deux lignes d'un tableau de versions : le même verdict que la phrase, en moins de mots. */
export function baselineLines(scores: AssetScoreMeasuresResponse): BaselineLine[] {
  const line = (label: string, error: number, baseline: number, beats: boolean) => ({
    label,
    error: formatRate(error, ERROR_DIGITS),
    baseline: formatRate(baseline, ERROR_DIGITS),
    beats,
  });
  return [
    line("Risque", scores.riskError, scores.riskBaselineError, scores.riskBeatsBaseline),
    line("Rendement", scores.returnError, scores.returnBaselineError, scores.returnBeatsBaseline),
  ];
}
