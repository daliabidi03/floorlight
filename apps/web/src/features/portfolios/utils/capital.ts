import { MINOR_UNITS, type ReferenceCurrency } from "@/shared/i18n/currencies";

/** Bornes du capital initial, les mêmes que core-api (PortfolioRules). */
export const MIN_INITIAL_CAPITAL = 100;
export const MAX_INITIAL_CAPITAL = 1_000_000_000;
export const MAX_PORTFOLIO_NAME_LENGTH = 60;

/** Capital proposé à l'ouverture : 100 000 unités, comme sur la plupart des simulateurs. */
export const SUGGESTED_INITIAL_CAPITAL = "100000";

/** Combien de décimales la saisie peut avoir : celles de la devise (aucune pour le yen). */
export function decimalsHint(currency: ReferenceCurrency): string {
  const units = MINOR_UNITS[currency];
  return units === 0 ? "sans décimale" : `${String(units)} décimales au plus`;
}
