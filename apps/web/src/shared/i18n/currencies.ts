import { type CurrencyCode, formatMoney } from "./format";

/** Devises de référence d'un portefeuille et du profil (ADR-012 D2), dans l'ordre de la liste. */
export const REFERENCE_CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CHF",
  "TND",
] as const satisfies readonly CurrencyCode[];

export type ReferenceCurrency = (typeof REFERENCE_CURRENCIES)[number];

export const CURRENCY_NAMES: Record<ReferenceCurrency, string> = {
  USD: "Dollar américain",
  EUR: "Euro",
  GBP: "Livre sterling",
  JPY: "Yen japonais",
  CHF: "Franc suisse",
  TND: "Dinar tunisien",
};

/** Décimales officielles (ISO 4217), les mêmes que core-api : 0 pour le yen, 3 pour le dinar. */
export const MINOR_UNITS: Record<ReferenceCurrency, number> = {
  USD: 2,
  EUR: 2,
  GBP: 2,
  JPY: 0,
  CHF: 2,
  TND: 3,
};

/**
 * Décimales officielles d'une devise quelconque (AUD-33) : celles des devises de référence, sinon
 * celles qu'ISO 4217 donne au navigateur (HKD 2, KRW 0…) ; 2 pour un code que le navigateur ne
 * connaît pas.
 */
export function minorUnitsOf(currency: string): number {
  if (currency in MINOR_UNITS) {
    return MINOR_UNITS[currency as ReferenceCurrency];
  }
  try {
    return (
      new Intl.NumberFormat("fr-FR", { style: "currency", currency }).resolvedOptions()
        .maximumFractionDigits ?? DEFAULT_MINOR_UNITS
    );
  } catch (unknownCode) {
    // Un code hors d'ISO 4217 : les décimales les plus courantes, plutôt qu'une erreur à l'écran
    if (unknownCode instanceof RangeError) {
      return DEFAULT_MINOR_UNITS;
    }
    throw unknownCode;
  }
}

const DEFAULT_MINOR_UNITS = 2;

/** Un montant avec les décimales de sa devise : « 1 234,56 USD », « 150 000 JPY », « 9,750 TND ». */
export function formatAmount(value: number | string, currency: ReferenceCurrency): string {
  return formatMoney(value, currency, MINOR_UNITS[currency]);
}

/** Un gain ou une perte, toujours signé (NFR-02) : « +42,17 USD », « -8,30 USD », « 0,00 USD ». */
export function formatSignedAmount(value: number | string, currency: ReferenceCurrency): string {
  const amount = formatAmount(value, currency);
  return Number(value) > 0 ? `+${amount}` : amount;
}

/** « Dinar tunisien (TND) » : libellé d'une liste de devises. */
export function currencyOptionLabel(currency: ReferenceCurrency): string {
  return `${CURRENCY_NAMES[currency]} (${currency})`;
}
