import type { ModelAllocationLineResponse } from "@/shared/lib/api/generated/core-api";

/** Six couleurs dans la palette des graphiques (docs/02 §3) : au-delà, les lignes vont dans « Autres ». */
export const MAX_SLICES = 6;

/** La clé de la part qui réunit les plus petites lignes. */
export const OTHERS_KEY = "others";

/**
 * La palette des graphiques (docs/02 §3), dans un ordre propre aux répartitions (critique du
 * 24/11/2026) : bleu, or, rose, vermillon — quatre teintes nettement différentes ; puis le
 * vert-bleu (`--chart-3`), tout près du vert des gains et des pastilles « Prête », seulement à
 * partir de cinq parts ; le bleu foncé (`--chart-5`), proche du premier bleu, en dernier.
 */
const CHART_COLORS = ["--chart-3", "--chart-1", "--chart-2", "--chart-4", "--chart-6", "--chart-5"];

/**
 * La couleur d'une part d'après son rang dans l'anneau : la même dans l'anneau, sa légende, la
 * barre empilée et les pastilles des lignes saisies (EXT-236-R2).
 */
export function allocationColorOf(rank: number): string {
  return `var(${CHART_COLORS[rank % CHART_COLORS.length] ?? "--chart-5"})`;
}

export interface AllocationSlice {
  key: string;
  label: string;
  /** Part du modèle, entre 0 et 1, telle que market-engine l'a mesurée. */
  weight: number;
}

type Line = Pick<ModelAllocationLineResponse, "key" | "label" | "weight">;

/**
 * Les parts de l'anneau et de la barre empilée (EXT-235) : les plus grandes lignes, puis « Autres »
 * qui réunit le reste. Aucune part n'est recalculée : « Autres » est la somme des poids reçus, et le
 * total des parts est celui des lignes du serveur (100 % pour un modèle complet).
 */
export function allocationSlices(
  lines: readonly Line[],
  maxSlices = MAX_SLICES,
): AllocationSlice[] {
  const sorted = [...lines].sort((first, second) => second.weight - first.weight);
  if (sorted.length <= maxSlices) {
    return sorted.map(({ key, label, weight }) => ({ key, label, weight }));
  }
  const kept = sorted.slice(0, maxSlices - 1);
  const rest = sorted.slice(maxSlices - 1);
  return [
    ...kept.map(({ key, label, weight }) => ({ key, label, weight })),
    {
      key: OTHERS_KEY,
      label: `Autres (${String(rest.length)} lignes)`,
      weight: rest.reduce((sum, line) => sum + line.weight, 0),
    },
  ];
}

/** La somme des parts : 1 pour un modèle dont toutes les lignes sont mesurées. */
export function totalWeight(slices: readonly AllocationSlice[]): number {
  return slices.reduce((sum, slice) => sum + slice.weight, 0);
}
