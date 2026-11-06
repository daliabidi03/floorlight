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
