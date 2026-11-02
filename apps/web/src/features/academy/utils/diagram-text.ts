import { type CurrencyCode, formatMoney, formatNumber, formatPercent } from "@/shared/i18n/format";

const KNOWN_CURRENCIES: readonly string[] = ["USD", "EUR", "TND", "GBP", "JPY", "CHF"];

function isCurrencyCode(currency: string): currency is CurrencyCode {
  return KNOWN_CURRENCIES.includes(currency);
}

/** Un montant dans la devise du schéma, ou un nombre seul si le schéma n'en a pas. */
export function amountText(value: number, currency: string | null, fractionDigits = 2): string {
  if (currency === null) {
    return formatNumber(String(value), fractionDigits);
  }
  return isCurrencyCode(currency)
    ? formatMoney(String(value), currency, fractionDigits)
    : `${formatNumber(String(value), fractionDigits)} ${currency}`;
}

/** Un gain ou une perte, toujours signé (« +3 000,00 USD »). */
export function signedAmountText(value: number, currency: string | null): string {
  const text = amountText(Math.abs(value), currency);
  if (Math.abs(value) < 0.005) {
    return text;
  }
  return value > 0 ? `+${text}` : `−${text}`;
}

/** Un pourcentage saisi comme dans la leçon (5 pour 5 %), sans signe : « 5,0 % ». */
export function percentText(percent: number, fractionDigits = 1): string {
  return `${formatNumber(String(percent), fractionDigits)} %`;
}

/** Un rapport (0,14) en pourcentage signé : « +14,0 % ». */
export function signedRatioText(ratio: number, fractionDigits = 1): string {
  return formatPercent(String(ratio), fractionDigits);
}

/** Le ton d'un résultat : gain, perte ou neutre. */
export function toneOf(value: number): "gain" | "loss" | "neutral" {
  if (value > 0.005) {
    return "gain";
  }
  return value < -0.005 ? "loss" : "neutral";
}
