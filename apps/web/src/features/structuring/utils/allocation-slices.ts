import type { ModelAllocationLineResponse } from "@/shared/lib/api/generated/core-api";

/** Six couleurs dans la palette des graphiques (docs/02 §3) : au-delà, les lignes vont dans « Autres ». */
export const MAX_SLICES = 6;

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
      key: "others",
      label: `Autres (${String(rest.length)} lignes)`,
      weight: rest.reduce((sum, line) => sum + line.weight, 0),
    },
  ];
}

/** La somme des parts : 1 pour un modèle dont toutes les lignes sont mesurées. */
export function totalWeight(slices: readonly AllocationSlice[]): number {
  return slices.reduce((sum, slice) => sum + slice.weight, 0);
}
