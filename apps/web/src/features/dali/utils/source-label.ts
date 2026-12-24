const FORMULA_CODE = /^F-[A-Z]+-\d+ — /;

/**
 * La source d'une réponse en mots de lecteur : le corpus de Dali nomme des fichiers du projet
 * (« docs/formules.md, fiche F-RSK-01 »), qui ne disent rien à un utilisateur.
 */
export function sourceLabel(source: string): string {
  if (source.startsWith("docs/formules.md")) {
    return "Méthodes de calcul de Floorlight";
  }
  if (source.startsWith("docs/decisions/")) {
    return "Choix de conception de Floorlight";
  }
  return source.startsWith("data/") ? "Fiches des jeux de données" : source;
}

/** Le titre d'un passage, sans le code interne de sa fiche (« F-RSK-05 — Ratios de Sharpe »). */
export function passageTitle(title: string): string {
  return title.replace(FORMULA_CODE, "");
}
