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
