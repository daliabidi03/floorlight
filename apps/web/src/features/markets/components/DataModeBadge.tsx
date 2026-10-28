import { CirclePause, TriangleAlert } from "lucide-react";

import type { DataSource, MarketStatusResponse } from "@/shared/lib/api/generated/market-engine";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { DataBadge } from "@/shared/ui/DataBadge";

import { DATA_KIND_OF_SOURCE } from "../utils/labels";
import { fallbackExplanation } from "../utils/real-delayed";

/**
 * Mode des données, toujours visible (CLAUDE.md §5) ; signale aussi un fil des prix arrêté, et le
 * repli du mode Réel différé sur le mode Simulé (ADR-007 D17). Avec `source`, il décrit un seul
 * prix (une obligation reste simulée en Réel différé) ; sinon, toute la plateforme.
 */
export function DataModeBadge({
  status,
  source,
}: {
  status: MarketStatusResponse;
  source?: DataSource;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const fallback = source === undefined ? fallbackExplanation(status.realDelayed, timezone) : null;
  if (status.isFeedRunning && fallback !== null) {
    return (
      <span
        title={fallback}
        className="inline-flex items-center gap-1 rounded-field border border-warning px-2 py-0.5 text-xs font-medium whitespace-nowrap text-warning-text"
      >
        <TriangleAlert size={12} aria-hidden="true" />
        Simulé (repli)
      </span>
    );
  }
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
  return <DataBadge kind={DATA_KIND_OF_SOURCE[source ?? status.source]} />;
}
