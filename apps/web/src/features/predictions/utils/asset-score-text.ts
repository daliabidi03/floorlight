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
