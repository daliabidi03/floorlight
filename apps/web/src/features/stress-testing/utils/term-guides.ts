import { formatRate } from "@/shared/i18n/format";
import type { IndicatorGuideResponse } from "@/shared/lib/api/generated/risk-lab";

const RATE_DIGITS = 1;

/**
 * Le seuil d'un indicateur, dans le sens où il compte : « Rouge sous 10,0 %, orange sous 12,0 % »
 * pour un ratio qui ne doit pas baisser ; « au-dessus » pour un ratio qui ne doit pas monter.
 */
export function thresholdText(
  indicator: Pick<IndicatorGuideResponse, "red" | "orange" | "isLowBad" | "basis">,
): string {
  const side = indicator.isLowBad ? "sous" : "au-dessus de";
  const kind = indicator.basis === "REGULATORY" ? "minimum de la BCT" : "repère de lecture";
  return `Rouge ${side} ${formatRate(indicator.red, RATE_DIGITS)} (${kind}), orange ${side} ${formatRate(indicator.orange, RATE_DIGITS)}.`;
}
