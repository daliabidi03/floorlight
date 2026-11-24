import { DATA_KIND_OF_SOURCE, MODE_LABELS, SOURCE_LABELS } from "@/features/markets/utils/labels";
import type { DataSource, MarketMode } from "@/shared/lib/api/generated/market-engine";
import type { DataKind } from "@/shared/ui/DataBadge";

/** La date à partir de laquelle core-api enregistre la source du prix d'une exécution (V94). */
export const PRICE_SOURCE_RECORDED_SINCE = "18/11/2026";

const DATA_SOURCES: readonly DataSource[] = [
  "SIMULATED",
  "HISTORICAL_REPLAY",
  "REAL_DELAYED",
  "COMPUTED_FROM_CURVE",
];
const MARKET_MODES: readonly MarketMode[] = ["SIMULATED", "HISTORICAL_REPLAY", "REAL_DELAYED"];

function isDataSource(value: string): value is DataSource {
  return DATA_SOURCES.some((source) => source === value);
}

function isMarketMode(value: string): value is MarketMode {
  return MARKET_MODES.some((mode) => mode === value);
}

/** Ce que l'écran dit de la provenance du prix d'une exécution (ADR-107 D1, règle d'or 19). */
export type PriceProvenance =
  | { isRecorded: true; kind: DataKind; source: string; mode: string }
  | { isRecorded: false; label: string };

/**
 * Le badge de la source d'un prix exécuté, et le mode du moteur qui l'a produit ; « non enregistrée »
 * pour une exécution d'avant le 18/11/2026, jamais une source devinée après coup.
 */
export function priceProvenanceOf(
  priceSource: string | null | undefined,
  priceMode: string | null | undefined,
): PriceProvenance {
  if (priceSource === null || priceSource === undefined || !isDataSource(priceSource)) {
    return {
      isRecorded: false,
      label: `Source non enregistrée (avant le ${PRICE_SOURCE_RECORDED_SINCE})`,
    };
  }
  const mode =
    priceMode !== null && priceMode !== undefined && isMarketMode(priceMode)
      ? MODE_LABELS[priceMode]
      : "—";
  return {
    isRecorded: true,
    kind: DATA_KIND_OF_SOURCE[priceSource],
    source: SOURCE_LABELS[priceSource],
    mode,
  };
}

/** « Réel différé, Rejeu historique » : les modes d'un portefeuille, dans l'ordre du serveur. */
export function modesLabel(modes: readonly string[]): string {
  return modes.map((mode) => (isMarketMode(mode) ? MODE_LABELS[mode] : mode)).join(" et ");
}
