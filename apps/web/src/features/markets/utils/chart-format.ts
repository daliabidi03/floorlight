import { type Time, TickMarkType } from "lightweight-charts";

import type { Timeframe } from "@/shared/lib/api/generated/market-engine";
import { formatNumber } from "@/shared/i18n/format";

import { decimalsOf } from "./price-format";
import { isIntraday } from "./timeframes";

const LOCALE = "fr-FR";

/** Les bougies du graphique sont datées en secondes UTC (voir chart-data.ts). */
function toDate(time: Time): Date {
  return new Date(Number(time) * 1_000);
}

/**
 * Fuseau d'affichage : celui de l'utilisateur pour les heures ; UTC pour une bougie journalière
 * ou plus longue, datée de sa journée (sinon le 27/10 deviendrait le 26/10 à New York).
 */
function displayZone(timeframe: Timeframe, timezone: string): string {
  return isIntraday(timeframe) ? timezone : "UTC";
}

function format(time: Time, zone: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone: zone, ...options }).format(toDate(time));
}

/** Graduations de l'axe du temps, au format fr-FR (« 2026 », « oct. », « 27 », « 15:05 »). */
export function tickMarkFormatter(timeframe: Timeframe, timezone: string) {
  const zone = displayZone(timeframe, timezone);
  return (time: Time, type: TickMarkType): string => {
    switch (type) {
      case TickMarkType.Year:
        return format(time, zone, { year: "numeric" });
      case TickMarkType.Month:
        return format(time, zone, { month: "short" });
      case TickMarkType.DayOfMonth:
        return format(time, zone, { day: "numeric" });
      case TickMarkType.Time:
        return format(time, zone, { hour: "2-digit", minute: "2-digit" });
      case TickMarkType.TimeWithSeconds:
        return format(time, zone, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    }
  };
}

/** Date affichée sous le réticule : « 27/10/2026 15:05 », ou « 27/10/2026 » à partir de D1. */
export function crosshairTimeFormatter(timeframe: Timeframe, timezone: string) {
  const zone = displayZone(timeframe, timezone);
  const options: Intl.DateTimeFormatOptions = isIntraday(timeframe)
    ? { dateStyle: "short", timeStyle: "short" }
    : { dateStyle: "short" };
  return (time: Time): string => format(time, zone, options);
}

/** Prix au format fr-FR, avec les décimales du pas de cotation (« 191,30 », « 1,11306 »). */
export function priceFormatter(tickSize: string) {
  const decimals = decimalsOf(tickSize);
  return (price: number): string => formatNumber(price, decimals);
}

/** Pas minimal de l'échelle des prix : le pas de cotation de l'instrument. */
export function minimumMove(tickSize: string): number {
  return Number(tickSize);
}
