import type { Nature, StrategyAction } from "@/shared/lib/api/generated/market-engine";
import type { DataKind } from "@/shared/ui/DataBadge";

/** États d'une partie de niveau, tels que market-engine les envoie. */
export const PLAYING = "PLAYING";
export const PASSED = "PASSED";

/** Chaque niveau porte l'étiquette de sa nature (EXT-37, EXT-38, règle d'or 19). */
const NATURE_BADGES: Record<Nature, DataKind> = {
  FICTIVE: "fictional",
  SIMULATED: "simulated",
  REAL: "historical",
};

export function natureBadgeOf(nature: Nature): DataKind {
  return NATURE_BADGES[nature];
}

/** Ce que ferait chaque stratégie à la dernière clôture jouée (F-GAM-06). */
export const STRATEGY_ACTION_LABELS: Record<StrategyAction, string> = {
  BUY: "Acheter",
  SELL: "Vendre",
  HOLD: "Garder",
  STAY_OUT: "Rester à l'écart",
  WAIT: "Attendre",
};
