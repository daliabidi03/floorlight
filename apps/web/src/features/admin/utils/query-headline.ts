const TABLE_PATTERN = /\b(?:from|into|update|join)\s+((?:"?\w+"?\.)*"?\w+"?)/i;

/**
 * Sur quoi porte une requête, en une ligne courte : son verbe et sa première table (« SELECT ·
 * orders »). Le texte complet reste derrière « Voir la requête » (supervision, EXT-242).
 */
export function queryHeadline(query: string): string {
  const verb = query.trim().split(/\s+/, 1)[0]?.toUpperCase() ?? "";
  const table = TABLE_PATTERN.exec(query)?.[1]?.replaceAll('"', "");
  if (verb === "") {
    return "Requête";
  }
  return table === undefined ? verb : `${verb} · ${table}`;
}
