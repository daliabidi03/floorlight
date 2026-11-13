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
