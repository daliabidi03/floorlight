import { formatRate } from "@/shared/i18n/format";
import type {
  AllocationResponse,
  PortfolioRecommendationResponse,
} from "@/shared/lib/api/generated/ai-service";

const RATE_DIGITS = 1;

function change(before: number, after: number): string {
  return `de ${formatRate(before, RATE_DIGITS)} à ${formatRate(after, RATE_DIGITS)}`;
}

/** Le gain attendu d'une proposition, en risque et en rendement (IA-PRD-02). */
export function gainText(current: AllocationResponse, proposed: AllocationResponse): string {
  const risk = `le risque annuel passe ${change(current.volatility, proposed.volatility)}`;
  if (current.expectedReturn === null || proposed.expectedReturn === null) {
    return `${risk}.`;
  }
  const expected = change(current.expectedReturn, proposed.expectedReturn);
  return `${risk}, le rendement annuel attendu ${expected}.`;
}

/** Ce que vaut le modèle de rendement, dit sans détour (CLAUDE.md §10). */
export function returnModelText(recommendation: PortfolioRecommendationResponse): string {
  const version = recommendation.returnModelVersion;
  if (version === null) {
    return "Aucun score des actifs n'est actif : Markowitz n'est pas proposé.";
  }
  const verdict =
    recommendation.returnModelBeatsBaseline === true
      ? "bat sa référence"
      : "ne bat pas sa référence : ce rendement attendu est à lire avec prudence";
  return `Rendements attendus du score des actifs, version ${String(version)}, qui ${verdict}.`;
}
