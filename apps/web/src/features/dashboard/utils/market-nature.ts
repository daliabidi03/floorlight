import type { DataKind } from "@/shared/ui/data-kinds";

/**
 * La nature des cours d'une mesure, d'après le mode du moteur et son historique (règles d'or 6 et
 * 19, relecture n° 2 d'EXT-243) : rien de plus en réel différé, « Simulé » en mode Simulé,
 * « Rejeu » en rejeu historique, et « Synthétique » quand l'historique a été complété.
 */
export function natureKindsOf(marketMode: string, hasSyntheticHistory: boolean): DataKind[] {
  const kinds: DataKind[] = [];
  if (marketMode === "SIMULATED") {
    kinds.push("simulated");
  } else if (marketMode === "HISTORICAL_REPLAY") {
    kinds.push("replay");
  }
  if (hasSyntheticHistory) {
    kinds.push("synthetic");
  }
  return kinds;
}

/** Le pouls porte sur des cours différés d'un fournisseur seulement en mode Réel différé. */
export function isRealDelayed(marketMode: string): boolean {
  return marketMode === "REAL_DELAYED";
}
