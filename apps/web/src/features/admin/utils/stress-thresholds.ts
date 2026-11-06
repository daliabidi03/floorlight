import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";
import type { ThresholdResponse } from "@/shared/lib/api/generated/risk-lab";

const PERCENT = 100;
const INPUT_DIGITS = 2;

/** 0.12 → « 12 » : ce que l'administrateur lit et saisit, en pourcentage. */
export function percentInput(ratio: number): string {
  return String(Number((ratio * PERCENT).toFixed(INPUT_DIGITS))).replace(".", ",");
}

/** « 12,5 » → 0.125 ; null quand ce n'est pas un nombre. */
export function ratioOf(input: string): number | null {
  const value = Number(normalizeDecimalInput(input));
  return input.trim() === "" || Number.isNaN(value) ? null : value / PERCENT;
}

/** Le seuil orange vient avant le rouge, dans le sens où l'indicateur se dégrade. */
export function isThresholdOrdered(isLowBad: boolean, orange: number, red: number): boolean {
  return isLowBad ? orange > red : orange < red;
}

/** Comment lire les deux seuils de cet indicateur. */
export function directionText(threshold: Pick<ThresholdResponse, "isLowBad">): string {
  return threshold.isLowBad
    ? "Cet indicateur se dégrade en baissant : orange au-dessus de rouge."
    : "Cet indicateur se dégrade en montant : orange en dessous de rouge.";
}
