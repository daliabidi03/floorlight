/**
 * Formatage des nombres, montants, pourcentages et dates au format fr-FR (CLAUDE.md §3).
 * Les montants arrivent de l'API sous forme de chaînes décimales exactes ; la conversion en
 * nombre ne sert qu'à l'affichage, jamais à un calcul.
 */

const LOCALE = "fr-FR";

export type CurrencyCode = "USD" | "EUR" | "TND" | "GBP" | "JPY" | "CHF";

const CURRENCY_CODES: readonly string[] = ["USD", "EUR", "TND", "GBP", "JPY", "CHF"];

/** Vrai pour une devise que `formatMoney` sait écrire (une cotation peut en avoir une autre). */
export function isCurrencyCode(value: string | null): value is CurrencyCode {
  return value !== null && CURRENCY_CODES.includes(value);
}

type Numeric = number | string;

/**
 * Construire un formateur `Intl` coûte cher (la locale et le fuseau se chargent à chaque fois) :
 * un écran qui écrit des centaines de nombres en construisait autant, et le premier affichage du
 * tableau de bord en restait bloqué (EXT-243, Lighthouse du 01/12/2026). Chaque formateur est gardé
 * selon sa locale et ses options, puis resservi : le texte écrit est le même.
 */
const NUMBER_FORMATS = new Map<string, Intl.NumberFormat>();
const DATE_TIME_FORMATS = new Map<string, Intl.DateTimeFormat>();

function numberFormatOf(options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = JSON.stringify(options);
  let format = NUMBER_FORMATS.get(key);
  if (format === undefined) {
    format = new Intl.NumberFormat(LOCALE, options);
    NUMBER_FORMATS.set(key, format);
  }
  return format;
}

function dateTimeFormatOf(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = JSON.stringify([locale, options]);
  let format = DATE_TIME_FORMATS.get(key);
  if (format === undefined) {
    format = new Intl.DateTimeFormat(locale, options);
    DATE_TIME_FORMATS.set(key, format);
  }
  return format;
}

function toNumber(value: Numeric): number {
  return typeof value === "number" ? value : Number(value);
}

/**
 * Signe seulement pour un nombre négatif après l'arrondi : -0,001 s'écrit « 0,00 », jamais « -0,00 »
 * (un bêta de -0,0018 n'est pas négatif à deux décimales).
 */
const NO_NEGATIVE_ZERO = "negative";

/** 1234.5 → « 1 234,50 » */
export function formatNumber(
  value: Numeric,
  fractionDigits = 2,
  maximumFractionDigits = fractionDigits,
): string {
  return numberFormatOf({
    signDisplay: NO_NEGATIVE_ZERO,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits,
  }).format(toNumber(value));
}

/** Nombre sans décimales imposées : 0.0001 → « 0,0001 », 1000000 → « 1 000 000 ». */
export function formatPlainNumber(value: Numeric, maximumFractionDigits = 4): string {
  return numberFormatOf({
    signDisplay: NO_NEGATIVE_ZERO,
    maximumFractionDigits,
  }).format(toNumber(value));
}

/** (1234.56, "USD") → « 1 234,56 USD » : la devise est toujours écrite en toutes lettres. */
export function formatMoney(value: Numeric, currency: CurrencyCode, fractionDigits = 2): string {
  return numberFormatOf({
    style: "currency",
    currency,
    currencyDisplay: "code",
    signDisplay: NO_NEGATIVE_ZERO,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(toNumber(value));
}

/** 0.024 → « +2,4 % » ; -0.031 → « -3,1 % » ; 0 → « 0,0 % ». Le signe est toujours affiché. */
export function formatPercent(ratio: Numeric, fractionDigits = 1): string {
  return numberFormatOf({
    style: "percent",
    signDisplay: "exceptZero",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(toNumber(ratio));
}

/** Date UTC stockée → « 26/10/2026 14:05 » dans le fuseau de l'utilisateur. */
export function formatDateTime(value: Date | string, timeZone?: string): string {
  return dateTimeFormatOf(LOCALE, {
    dateStyle: "short",
    timeStyle: "short",
    ...(timeZone === undefined ? {} : { timeZone }),
  }).format(typeof value === "string" ? new Date(value) : value);
}

/** Date et heure à la seconde → « 02/03/2020 15:35:09 » (horloge du rejeu). */
export function formatDateTimeSeconds(value: Date, timeZone?: string): string {
  return dateTimeFormatOf(LOCALE, {
    dateStyle: "short",
    timeStyle: "medium",
    ...(timeZone === undefined ? {} : { timeZone }),
  }).format(value);
}

/** Heure seule → « 14:05:09 » (horloge de séance). */
export function formatTime(value: Date, timeZone?: string): string {
  return dateTimeFormatOf(LOCALE, {
    timeStyle: "medium",
    ...(timeZone === undefined ? {} : { timeZone }),
  }).format(value);
}

/** Le fuseau en abrégé → « UTC+1 », pour dire à côté d'une heure dans quel fuseau elle est lue. */
export function formatZone(value: Date, timeZone?: string): string {
  const parts = dateTimeFormatOf(LOCALE, {
    timeZoneName: "short",
    ...(timeZone === undefined ? {} : { timeZone }),
  }).formatToParts(value);
  return parts.find((part) => part.type === "timeZoneName")?.value ?? "";
}

/**
 * Un fuseau en clair → « UTC−3, heure normale d’Argentine », jamais l'identifiant technique
 * « America/Argentina/Buenos_Aires » (EXT-241, V-03). Le décalage est celui du jour `at` (heure
 * d'été comprise) ; le nom est celui que le navigateur donne en français.
 */
export function formatTimeZoneName(timeZone: string, at: Date = new Date()): string {
  const part = (style: "shortOffset" | "longGeneric") =>
    dateTimeFormatOf(LOCALE, { timeZone, timeZoneName: style })
      .formatToParts(at)
      .find((each) => each.type === "timeZoneName")?.value ?? "";
  const offset = part("shortOffset").replace(/^UTC\+0$/, "UTC");
  const name = part("longGeneric");
  // Sans nom propre (UTC), le navigateur répète le décalage : il n'est dit qu'une fois
  return name === "" || name.startsWith("UTC") || name.startsWith("GMT")
    ? offset
    : `${offset}, ${name}`;
}

/** Heure sans secondes → « 13:00 », dans le fuseau donné (celui de l'utilisateur par défaut). */
export function formatClock(value: Date | string, timeZone?: string): string {
  return dateTimeFormatOf(LOCALE, {
    hour: "2-digit",
    minute: "2-digit",
    ...(timeZone === undefined ? {} : { timeZone }),
  }).format(typeof value === "string" ? new Date(value) : value);
}

/** Jour d'un instant dans un fuseau donné → « 26/10/2026 » (ex. journée d'un cours officiel). */
export function formatDayIn(value: Date | string, timeZone: string): string {
  return dateTimeFormatOf(LOCALE, { dateStyle: "short", timeZone }).format(
    typeof value === "string" ? new Date(value) : value,
  );
}

/** Jour d'un instant dans un fuseau donné, au format ISO → « 2026-10-31 » (pour grouper par jour). */
export function isoDayIn(value: Date | string, timeZone: string): string {
  const parts = dateTimeFormatOf("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  }).formatToParts(typeof value === "string" ? new Date(value) : value);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** Jour sans heure (« 2026-11-26 ») → « jeudi 26/11/2026 », le même jour partout. */
export function formatDayWithWeekday(day: string): string {
  return dateTimeFormatOf(LOCALE, {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(day));
}

/** Date seule → « 15/11/2035 ». Une date sans heure (« 2035-11-15 ») reste ce jour-là partout. */
export function formatDate(value: Date | string): string {
  const isDateOnly = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  return dateTimeFormatOf(LOCALE, {
    dateStyle: "short",
    ...(isDateOnly ? { timeZone: "UTC" } : {}),
  }).format(typeof value === "string" ? new Date(value) : value);
}

/** Écart en points de pourcentage, signé : 0.05 → « +5,00 pts » (score de l'Arène, F-ARN-01). */
export function formatPoints(ratio: Numeric, fractionDigits = 2): string {
  const points = numberFormatOf({
    signDisplay: "exceptZero",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(toNumber(ratio) * 100);
  return `${points} pts`;
}

/** Taux (coupon, taux directeur) : 0.0425 → « 4,25 % », sans signe : ce n'est pas une variation. */
export function formatRate(ratio: Numeric, fractionDigits = 2): string {
  return numberFormatOf({
    style: "percent",
    signDisplay: NO_NEGATIVE_ZERO,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(toNumber(ratio));
}

const RELATIVE_STEPS: { unit: Intl.RelativeTimeFormatUnit; seconds: number }[] = [
  { unit: "day", seconds: 86_400 },
  { unit: "hour", seconds: 3_600 },
  { unit: "minute", seconds: 60 },
];
const RELATIVE_FORMAT = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });
/** Au-delà d'une semaine, la date dit mieux que « il y a 12 jours ». */
const RELATIVE_LIMIT_SECONDS = 7 * 86_400;

/** Instant passé → « il y a 13 minutes », « il y a 2 heures », « hier » ; au-delà d'une semaine, la date. */
export function formatRelativeTime(value: Date | string, now: Date = new Date()): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const elapsed = Math.max(0, (now.getTime() - date.getTime()) / 1000);
  if (elapsed >= RELATIVE_LIMIT_SECONDS) {
    return formatDate(date);
  }
  for (const { unit, seconds } of RELATIVE_STEPS) {
    if (elapsed >= seconds) {
      return RELATIVE_FORMAT.format(-Math.floor(elapsed / seconds), unit);
    }
  }
  return "à l'instant";
}

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;

/**
 * Une durée en secondes, arrondie à la minute : 45 → « < 1 min », 720 → « 12 min »,
 * 3 900 → « 1 h 05 min », 0 → « 0 min ».
 */
export function formatDuration(seconds: number): string {
  if (seconds > 0 && seconds < SECONDS_PER_MINUTE) {
    return "< 1 min";
  }
  const minutes = Math.round(seconds / SECONDS_PER_MINUTE);
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;
  if (hours === 0) {
    return `${String(rest)} min`;
  }
  return `${formatPlainNumber(hours)} h ${String(rest).padStart(2, "0")} min`;
}

/**
 * Un nombre et son nom accordé, en français : 0 et 1 au singulier (« 1 niveau réussi »), au-delà
 * au pluriel (« 3 niveaux réussis »).
 */
export function countOf(count: number, singular: string, plural: string): string {
  return `${formatNumber(count, 0)} ${Math.abs(count) < 2 ? singular : plural}`;
}

/**
 * Une valeur signée dit son sens par son signe : le format d'une confiance ou d'un taux n'écrit pas
 * « + » pour une valeur positive (contributions d'une explication, EXT-241 partie D).
 */
export function signedText(text: string, value: number): string {
  return value > 0 && !text.startsWith("+") ? `+${text}` : text;
}
