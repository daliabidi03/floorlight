import { formatNumber } from "@/shared/i18n/format";

const MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

/**
 * Une date de frise telle que la source la donne (EXT-164) : « 2 juillet 1997 », « mars 2001 »
 * ou « 2011 ». Une date sans jour reste sans jour : rien n'est précisé au-delà de la source.
 */
export function crisisDateText(when: string): string {
  const [year, month, day] = when.split("-");
  const monthName = month === undefined ? undefined : MONTHS[Number(month) - 1];
  if (monthName === undefined) {
    return year ?? when;
  }
  return day === undefined
    ? `${monthName} ${year ?? ""}`
    : `${String(Number(day))} ${monthName} ${year ?? ""}`;
}

/** Une valeur tirée d'une série : « −7,6 % », « 22,8 % », « +2,3 points ». */
export function figureText(value: number, unit: string): string {
  const number = formatNumber(value, 1);
  return unit === "points" ? `${value > 0 ? "+" : ""}${number} points` : `${number} %`;
}
