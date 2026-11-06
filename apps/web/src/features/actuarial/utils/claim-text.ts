import { formatNumber } from "@/shared/i18n/format";
import type { ClaimModelResponse } from "@/shared/lib/api/generated/risk-lab";

const SCORE_DIGITS = 3;

export const CLAIM_ALGORITHM_OPTIONS = [
  { value: "LOGISTIC", label: "Régression logistique" },
  { value: "GRADIENT_BOOSTING", label: "Gradient boosting" },
] as const;

/** Le modèle qui classe le mieux les contrats : l'AUC la plus haute. */
export function bestClaimModel(models: ClaimModelResponse[]): ClaimModelResponse | null {
  return models.reduce<ClaimModelResponse | null>(
    (best, model) => (best === null || model.measures.auc > best.measures.auc ? model : best),
    null,
  );
}

/** Ce que le modèle apporte, face à la même probabilité pour tous. */
export function claimTakeaway(model: ClaimModelResponse): string {
  const auc = formatNumber(model.measures.auc, SCORE_DIGITS);
  const brier = formatNumber(model.measures.brier, SCORE_DIGITS);
  const reference = formatNumber(model.reference.brier, SCORE_DIGITS);
  const verdict =
    model.measures.brier < model.reference.brier
      ? "bat la probabilité unique"
      : "ne bat pas la probabilité unique";
  return `${model.name} ${verdict} : Brier ${brier} contre ${reference}, AUC ${auc}.`;
}

/** Une tranche de la calibration, écrite pour l'axe : 1 pour les contrats les moins risqués. */
export function bandDates(model: ClaimModelResponse): string[] {
  return model.measures.predicted.map((_, index) => String(index + 1));
}
