import { minorUnitsOf } from "@/shared/i18n/currencies";
import { formatNumber } from "@/shared/i18n/format";

/** Au plus de décimales d'un prix ou de frais (une paire de devises en a cinq, des frais quatre). */
const MAX_DECIMALS = 6;

/**
 * Un montant dans la devise de cotation : « 1 823,50 USD ». Au moins deux décimales, pour qu'une
 * colonne se lise d'un coup d'œil (docs/02 §11), et jamais moins que la valeur exacte n'en a
 * (« 1,08345 » reste entier, règle d'or 19).
 */
export function money(value: string, currency: string): string {
  return `${formatNumber(value, 2, MAX_DECIMALS)} ${currency}`;
}

/**
 * Le montant avec son sens pour les liquidités : un achat les diminue (« -306,00 USD »), une vente
 * les augmente (« +306,00 USD »). Le signe se lit sans la couleur.
 */
export function signedAmount(value: string, currency: string, side: string): string {
  return `${side === "BUY" ? "-" : "+"}${money(value, currency)}`;
}

/**
 * Des frais aux décimales de leur devise, comme dans le journal du portefeuille (AUD-33) ; leur
 * valeur exacte reste dans le panneau d'une exécution.
 */
export function fees(value: string, currency: string): string {
  const units = minorUnitsOf(currency);
  // Arrondi au pair le plus proche, comme le journal tenu par core-api (CLAUDE.md § 9)
  const rounded = new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: units,
    maximumFractionDigits: units,
    roundingMode: "halfEven",
  }).format(Number(value));
  return `${rounded} ${currency}`;
}
