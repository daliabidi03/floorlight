import { CirclePause, TriangleAlert } from "lucide-react";

import type {
  DataSource,
  MarketStatusResponse,
  QuoteProvider,
} from "@/shared/lib/api/generated/market-engine";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { DataBadge } from "@/shared/ui/DataBadge";

import { quoteDataKind } from "../utils/labels";
import { interruptionExplanation } from "../utils/real-delayed";

/**
 * Mode des données, toujours visible (CLAUDE.md §5) ; signale aussi un fil des prix arrêté, et le
 * fil interrompu du mode Réel différé : aucun fournisseur ne répond, chaque instrument garde son
 * dernier vrai cours (EXT-56). Avec `source`, il décrit un seul prix (une obligation tunisienne
 * reste simulée en Réel différé) ; sinon, toute la plateforme.
 */
export function DataModeBadge({
  status,
  source,
  provider,
  labelClassName,
}: {
  status: MarketStatusResponse;
  source?: DataSource;
  provider?: QuoteProvider | null;
  /** Classes du libellé (barre du haut : l'icône seule sous 420 px, le nom lu tout de même). */
  labelClassName?: string;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const interruption =
    source === undefined ? interruptionExplanation(status.realDelayed, timezone) : null;
  if (status.isFeedRunning && interruption !== null) {
    return (
      <span
        title={interruption}
        className="inline-flex items-center gap-1 rounded-field border border-warning px-2 py-0.5 text-xs font-medium whitespace-nowrap text-warning-text"
      >
        <TriangleAlert size={12} aria-hidden="true" />
        <span className={labelClassName}>Fil interrompu</span>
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
        <span className={labelClassName}>Prix figés</span>
      </span>
    );
  }
  return (
    <DataBadge
      kind={quoteDataKind(source ?? status.source, provider)}
      {...(labelClassName === undefined ? {} : { labelClassName })}
    />
  );
}
