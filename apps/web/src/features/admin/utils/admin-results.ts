export type ResultModule = "Marché" | "Intelligence artificielle" | "Risk Lab";

export const RESULT_MODULES: readonly ResultModule[] = [
  "Marché",
  "Intelligence artificielle",
  "Risk Lab",
];

/** Ce que chaque service renvoie : le même format, sans le module. */
interface ResultSummary {
  id: string;
  kindLabel: string;
  name: string;
  ownerId: string;
  createdAt: string;
}

export interface MergedResult extends ResultSummary {
  module: ResultModule;
}

export interface ResultRow extends MergedResult {
  ownerName: string | null;
}

/** Les listes des trois services réunies, du résultat le plus récent au plus ancien. */
export function mergedResults(
  lists: { module: ResultModule; results: ResultSummary[] }[],
): MergedResult[] {
  return lists
    .flatMap(({ module, results }) => results.map((result) => ({ ...result, module })))
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt));
}

/** Une clé unique : deux services peuvent en théorie partager un même identifiant. */
export function resultKey(row: MergedResult): string {
  return `${row.module}-${row.id}`;
}

/** Le pseudonyme de l'auteur, ou ce qu'on en sait quand core-api ne le connaît plus. */
export function ownerText(row: ResultRow): string {
  return row.ownerName ?? "Compte supprimé ou inconnu";
}

export type ResultPeriod = "week" | "month" | "all";

export const RESULT_PERIODS: { value: ResultPeriod; label: string }[] = [
  { value: "week", label: "7 jours" },
  { value: "month", label: "30 jours" },
  { value: "all", label: "Tout" },
];

const PERIOD_DAYS: Record<ResultPeriod, number | null> = { week: 7, month: 30, all: null };

/** L'instant où commence la période, au format des dates des services ; `null` : sans limite. */
export function periodStart(period: ResultPeriod, now: Date): string | null {
  const days = PERIOD_DAYS[period];
  return days === null ? null : new Date(now.getTime() - days * 86_400_000).toISOString();
}
