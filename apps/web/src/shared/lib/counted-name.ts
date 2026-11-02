import { formatNumber } from "@/shared/i18n/format";

/**
 * Nom d'une option de filtre pour les lecteurs d'écran : « Actions, 956 résultats ». Écrit en
 * entier plutôt que composé du libellé et du nombre affichés, que les navigateurs ne séparent pas
 * toujours d'un espace.
 */
export function countedName(label: string, count: number | null): string {
  if (count === null) {
    return label;
  }
  return `${label}, ${formatNumber(String(count), 0)} ${count > 1 ? "résultats" : "résultat"}`;
}

/** Nom d'un élément au singulier et au pluriel : { one: "flux", other: "flux" }. */
export interface ItemLabels {
  one: string;
  other: string;
}

/**
 * Bouton du bas d'une fenêtre de filtres (B3, ADR-022 D14) : il dit combien de résultats on va
 * voir, « Voir 12 instruments », ou qu'il n'y en a aucun ; « Voir les instruments » tant que le
 * nombre n'est pas connu.
 */
export function seeResultsLabel(count: number | null, labels: ItemLabels): string {
  if (count === null) {
    return `Voir les ${labels.other}`;
  }
  if (count === 0) {
    return "Aucun résultat : fermer";
  }
  return `Voir ${formatNumber(String(count), 0)} ${count > 1 ? labels.other : labels.one}`;
}
