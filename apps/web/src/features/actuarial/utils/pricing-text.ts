import { formatNumber, formatRate } from "@/shared/i18n/format";
import type { ContractRequest, PricingModelResponse } from "@/shared/lib/api/generated/risk-lab";

const GINI_DIGITS = 3;
const DEVIANCE_DIGITS = 2;
const AXIS_DIGITS = 0;

export const ALGORITHM_OPTIONS = [
  { value: "GLM", label: "GLM : Poisson pour la fréquence, Gamma pour le coût" },
  { value: "TWEEDIE", label: "GLM Tweedie sur la prime pure" },
  { value: "GRADIENT_BOOSTING", label: "Gradient boosting : fréquence et coût" },
] as const;

/** Un contrat ordinaire, à modifier : une valeur pour chaque variable du calculateur. */
export const DEFAULT_CONTRACT: ContractRequest = {
  driverAge: 40,
  bonusMalus: 60,
  vehicleAge: 6,
  vehiclePower: 6,
  density: 400,
  area: "C",
  fuel: "Diesel",
  vehicleBrand: "B12",
  region: "R24",
};

/** Le modèle le mieux classé de la liste : le Gini le plus haut. */
export function bestModel(models: PricingModelResponse[]): PricingModelResponse | null {
  return models.reduce<PricingModelResponse | null>(
    (best, model) => (best === null || model.measures.gini > best.measures.gini ? model : best),
    null,
  );
}

/** ST-RES-07 appliqué au tarif : ce que le modèle apporte, face à une prime unique. */
export function modelTakeaway(model: PricingModelResponse): string {
  const gini = formatNumber(model.measures.gini, GINI_DIGITS);
  const deviance = formatNumber(model.measures.premiumDeviance, DEVIANCE_DIGITS);
  const reference = formatNumber(model.reference.premiumDeviance, DEVIANCE_DIGITS);
  const verdict =
    model.measures.premiumDeviance < model.reference.premiumDeviance
      ? "bat la prime unique"
      : "ne bat pas la prime unique";
  return `${model.name} ${verdict} : déviance ${deviance} contre ${reference}, Gini ${gini}.`;
}

/** L'alerte honnête : un modèle peut classer mieux tout en estimant moins bien le coût seul. */
export function costWarning(model: PricingModelResponse): string | null {
  const { costDeviance } = model.measures;
  const reference = model.reference.costDeviance;
  if (costDeviance === null || reference === null || costDeviance <= reference) {
    return null;
  }
  return `Sur le coût moyen seul, ${model.name} fait moins bien qu'un coût unique : ${formatNumber(costDeviance, DEVIANCE_DIGITS)} contre ${formatNumber(reference, DEVIANCE_DIGITS)}. Trop peu de sinistres pour autant de paramètres.`;
}

/** Les parts d'exposition de l'axe, écrites comme des jours : le graphique n'a besoin que de clés. */
export function lorenzDates(model: PricingModelResponse): string[] {
  return model.measures.exposureShares.map(String);
}

export function shareLabel(share: string): string {
  return formatRate(Number(share), AXIS_DIGITS);
}
