import type { DataSource } from "@/shared/lib/api/generated/market-engine";
import type { DataKind } from "@/shared/ui/DataBadge";

/** Le badge de la source d'une cotation affichable à un visiteur. */
export const QUOTE_SOURCE_BADGES: Record<DataSource, DataKind> = {
  SIMULATED: "simulated",
  HISTORICAL_REPLAY: "replay",
  REAL_DELAYED: "real-delayed",
  COMPUTED_FROM_CURVE: "computed",
};

/** Variation simple depuis la clôture de la veille ; aucune si la clôture est nulle. */
export function changeRatioOf(price: string, previousClose: string): number | null {
  const previous = Number(previousClose);
  return previous === 0 ? null : (Number(price) - previous) / previous;
}
