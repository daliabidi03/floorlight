import type {
  MacroIndicatorKind,
  MacroIndicatorResponse,
  Zone,
} from "@/shared/lib/api/generated/market-engine";
import { formatDate } from "@/shared/i18n/format";
import type { GlossaryCode } from "@/shared/lib/glossary";

const LOCALE = "fr-FR";
/** L'API donne des taux décimaux (0.03875) ; l'écran, des pourcentages et des points. */
const PERCENT = 100;

export const ZONE_LABELS: Record<Zone, string> = {
  US: "États-Unis",
  EA: "Zone euro",
  GB: "Royaume-Uni",
  JP: "Japon",
  CH: "Suisse",
  TN: "Tunisie",
};

/** Nom court de la banque centrale de chaque zone, pour la phrase « À retenir ». */
export const CENTRAL_BANKS: Record<Zone, string> = {
  US: "la Fed",
  EA: "la BCE",
  GB: "la Banque d'Angleterre",
  JP: "la Banque du Japon",
  CH: "la BNS",
  TN: "la BCT",
};

export interface MacroIndicatorChoice {
  kind: MacroIndicatorKind;
  label: string;
  /** Définition et exemple : glossaire central (EXT-08). */
  glossaryCode: GlossaryCode;
  /** Décimales affichées : un taux directeur bouge par quart de point (3,875 %). */
  fractionDigits: number;
}

/** Les 4 indicateurs de UI-06, dans l'ordre des colonnes, avec leur bulle « C'est quoi ? ». */
export const MACRO_INDICATORS: MacroIndicatorChoice[] = [
  {
    kind: "POLICY_RATE",
    label: "Taux directeur",
    glossaryCode: "policy-rate",
    fractionDigits: 2,
  },
  {
    kind: "INFLATION",
    label: "Inflation sur un an",
    glossaryCode: "inflation",
    fractionDigits: 1,
  },
  {
    kind: "UNEMPLOYMENT",
    label: "Chômage",
    glossaryCode: "unemployment",
    fractionDigits: 1,
  },
  {
    kind: "GDP_GROWTH",
    label: "Croissance du PIB sur un an",
    glossaryCode: "gdp-growth",
    fractionDigits: 1,
  },
];

function choiceOf(kind: MacroIndicatorKind): MacroIndicatorChoice {
  const choice = MACRO_INDICATORS.find((indicator) => indicator.kind === kind);
  if (choice === undefined) {
    throw new Error(`Indicateur inconnu : ${kind}`);
  }
  return choice;
}

/** (POLICY_RATE, 0.03875) → « 3,875 % » ; (INFLATION, 0.03396548) → « 3,4 % ». */
export function formatMacroValue(kind: MacroIndicatorKind, rate: number): string {
  const digits = choiceOf(kind).fractionDigits;
  return new Intl.NumberFormat(LOCALE, {
    style: "percent",
    minimumFractionDigits: digits,
    // Un taux directeur fixé à 3,875 % s'écrit en entier, sans arrondi
    maximumFractionDigits: kind === "POLICY_RATE" ? digits + 1 : digits,
  }).format(rate);
}

/**
 * Écart en points, arrondi aux décimales affichées : un écart qui s'affiche « 0,0 » est stable.
 * La moitié s'éloigne de zéro dans les deux sens (-1,375 → -1,38 comme 1,375 → 1,38) :
 * `Math.round` seul arrondirait -1,375 à -1,37.
 */
function roundedPoints(kind: MacroIndicatorKind, change: number): number {
  const factor = 10 ** choiceOf(kind).fractionDigits;
  return (Math.sign(change) * Math.round(Math.abs(change) * PERCENT * factor)) / factor;
}

export type MacroTrend = "up" | "down" | "stable";

export function macroTrend(kind: MacroIndicatorKind, change: number): MacroTrend {
  const rounded = roundedPoints(kind, change);
  return rounded > 0 ? "up" : rounded < 0 ? "down" : "stable";
}

/**
 * Écart décimal (F-MAC-01) écrit en points de pourcentage : 0.0025 → « +0,25 pt » ;
 * -0.00034 → « 0,0 pt » (au dixième de point près, rien n'a bougé).
 */
export function formatPointChange(kind: MacroIndicatorKind, change: number): string {
  const digits = choiceOf(kind).fractionDigits;
  const number = new Intl.NumberFormat(LOCALE, {
    signDisplay: "exceptZero",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(roundedPoints(kind, change));
  return `${number}\u00a0pt`;
}

const QUARTER = /^(\d{4})-Q([1-4])$/;
const MONTH = /^(\d{4})-(\d{2})$/;

function monthOf(period: string, month: "short" | "long"): string | null {
  const parts = MONTH.exec(period);
  if (parts === null) {
    return null;
  }
  return new Intl.DateTimeFormat(LOCALE, { month, year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(Number(parts[1]), Number(parts[2]) - 1, 1)),
  );
}

/** « 2026-09 » → « sept. 2026 » ; « 2026-Q2 » → « T2 2026 » ; « 2025 » → « 2025 ». */
export function formatPeriod(period: string): string {
  const quarter = QUARTER.exec(period);
  if (quarter !== null) {
    return `T${quarter[2]} ${quarter[1]}`;
  }
  return monthOf(period, "short") ?? period;
}

/** Période en toutes lettres : « 2026-09 » → « septembre 2026 » ; « 2026-Q2 » → « 2e trimestre 2026 ». */
export function formatPeriodLong(period: string): string {
  const quarter = QUARTER.exec(period);
  if (quarter !== null) {
    const rank = quarter[2] === "1" ? "1er" : `${quarter[2]}e`;
    return `${rank} trimestre ${quarter[1]}`;
  }
  return monthOf(period, "long") ?? period;
}

function joinedFrench(items: string[]): string {
  return new Intl.ListFormat(LOCALE, { type: "conjunction" }).format(items);
}

/**
 * Ligne « À retenir » : les banques centrales qui ont changé leur taux directeur le dernier mois
 * publié. Ex. « En septembre 2026, 3 banques centrales sur 5 ont relevé leur taux directeur :
 * la Fed (+0,25 pt), la BCE (+0,25 pt) et la Banque du Japon (+0,25 pt). »
 */
export function macroTakeaway(indicators: MacroIndicatorResponse[]): string | null {
  const rates = indicators.filter((indicator) => indicator.kind === "POLICY_RATE");
  if (rates.length === 0) {
    return null;
  }
  const lastPeriod = rates
    .map((rate) => rate.latest.period)
    .reduce((latest, period) => (period > latest ? period : latest));
  const current = rates.filter((rate) => rate.latest.period === lastPeriod);
  const moved = current.filter(
    (rate) => rate.change !== null && macroTrend(rate.kind, rate.change) !== "stable",
  );
  const when = `${formatPeriodLong(lastPeriod)}${inProgressSuffix(current)}`;
  if (moved.length === 0) {
    return `En ${when}, aucune banque centrale n'a changé son taux directeur.`;
  }
  const trends = new Set(moved.map((rate) => macroTrend(rate.kind, rate.change ?? 0)));
  const verb = trends.size > 1 ? "changé" : trends.has("up") ? "relevé" : "baissé";
  const details = joinedFrench(
    moved.map(
      (rate) => `${CENTRAL_BANKS[rate.zone]} (${formatPointChange(rate.kind, rate.change ?? 0)})`,
    ),
  );
  const subject =
    moved.length === 1
      ? `1 banque centrale sur ${String(current.length)} a ${verb} son taux directeur`
      : `${String(moved.length)} banques centrales sur ${String(current.length)} ont ${verb} leur taux directeur`;
  return `En ${when}, ${subject} : ${details}.`;
}

/** Mois en cours, lu chaque jour : « (au 28/10/2026) » ; rien pour un mois clos. */
function inProgressSuffix(rates: MacroIndicatorResponse[]): string {
  const days = rates.flatMap((rate) =>
    rate.latest.observedOn === null ? [] : [rate.latest.observedOn],
  );
  if (days.length === 0) {
    return "";
  }
  const lastDay = days.reduce((latest, day) => (day > latest ? day : latest));
  return ` (au ${formatDate(lastDay)})`;
}

/**
 * Dates de mise à jour annoncées par les sources, que la licence de l'INS demande de citer :
 * « Institut National de la Statistique : mise à jour du 05/10/2026 ».
 */
export function sourceUpdates(
  indicators: MacroIndicatorResponse[],
  names: Record<string, string>,
): string[] {
  const latestBySource = new Map<string, string>();
  for (const indicator of indicators) {
    const { source, sourceUpdatedOn } = indicator.latest;
    const known = latestBySource.get(source);
    if (sourceUpdatedOn !== null && (known === undefined || sourceUpdatedOn > known)) {
      latestBySource.set(source, sourceUpdatedOn);
    }
  }
  return [...latestBySource].map(
    ([source, day]) => `${names[source] ?? source} : mise à jour du ${formatDate(day)}`,
  );
}
