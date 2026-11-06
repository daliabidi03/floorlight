import { formatNumber } from "@/shared/i18n/format";
import type { BankResultResponse } from "@/shared/lib/api/generated/risk-lab";

import { millionsOfDinars } from "./bank-format";

const SOLVENCY = "SOLVENCY_RATIO";

/** La ligne « À retenir » d'une banque (ST-RES-07) : tient-elle, et ce qu'il lui faudrait. */
export function bankTakeaway(bank: BankResultResponse): string {
  const score = formatNumber(bank.resilienceScore, 0);
  if (bank.yearsBeforeBreach === null) {
    return `La solvabilité reste au-dessus du minimum : résilience de ${score} sur 100.`;
  }
  return `La solvabilité passe sous le minimum en année ${String(bank.yearsBeforeBreach)} : il faudrait ${millionsOfDinars(bank.capitalNeed)} de fonds propres.`;
}

/** La valeur la plus basse de la solvabilité sur le scénario. */
export function lowestSolvency(bank: BankResultResponse): number | null {
  const line = bank.indicators.find((item) => item.code === SOLVENCY);
  return line === undefined ? null : Math.min(line.start, ...line.values);
}
