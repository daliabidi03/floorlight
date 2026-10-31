import {
  type CurrencyCode,
  formatMoney,
  formatNumber,
  formatPercent,
  formatRate,
} from "@/shared/i18n/format";

const NO_VALUE = "—";
/** Mois et année sur l'axe des dates d'une courbe de plusieurs années : « 03/2025 ». */
export function axisMonth(day: string): string {
  return `${day.slice(5, 7)}/${day.slice(0, 4)}`;
}

/** Valeur de l'axe, sans décimales ni devise (la devise est dans le sous-titre). */
export function axisAmount(value: number): string {
  return formatNumber(value, 0);
}

export function money(value: number | string, currency: string): string {
  return formatMoney(value, currency as CurrencyCode);
}

/** Une mesure qui peut manquer (Sharpe d'une stratégie jamais investie) : « — », jamais 0. */
export function percentOrNone(ratio: number | null, fractionDigits = 1): string {
  return ratio === null ? NO_VALUE : formatPercent(ratio, fractionDigits);
}

/** Un niveau, sans signe (une volatilité n'est pas une variation) : 0,214 → « 21,4 % ». */
export function rateOrNone(ratio: number | null): string {
  return ratio === null ? NO_VALUE : formatRate(ratio, 1);
}

export function ratioOrNone(ratio: number | null): string {
  return ratio === null ? NO_VALUE : formatNumber(ratio, 2);
}

/** Drawdown : une baisse, écrite avec son signe moins (0,25 → « -25,0 % »). */
export function drawdown(ratio: number): string {
  return ratio === 0 ? formatPercent(0) : formatPercent(-ratio);
}
