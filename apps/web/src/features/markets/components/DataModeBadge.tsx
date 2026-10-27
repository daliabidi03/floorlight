import { CirclePause } from "lucide-react";

import type { MarketStatusResponse } from "@/shared/lib/api/generated/market-engine";
import { DataBadge, type DataKind } from "@/shared/ui/DataBadge";

const KIND_OF_SOURCE: Record<MarketStatusResponse["source"], DataKind> = {
  SIMULATED: "simulated",
  HISTORICAL_REPLAY: "replay",
  REAL_DELAYED: "real-delayed",
};

/** Mode des données, toujours visible (CLAUDE.md §5) ; signale aussi un fil des prix arrêté. */
export function DataModeBadge({ status }: { status: MarketStatusResponse }) {
  if (!status.isFeedRunning) {
    return (
      <span
        title="Le moteur de marché ne publie plus de prix : les derniers prix connus restent affichés."
        className="inline-flex items-center gap-1 rounded-field border border-warning px-2 py-0.5 text-xs font-medium whitespace-nowrap text-warning-text"
      >
        <CirclePause size={12} aria-hidden="true" />
        Prix figés
      </span>
    );
  }
  return <DataBadge kind={KIND_OF_SOURCE[status.source]} />;
}
