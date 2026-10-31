import type { OverviewItemResponse } from "@/shared/lib/api/generated/market-engine";
import { DataBadge } from "@/shared/ui/DataBadge";

/**
 * Ce que vaut un chiffre du résumé (règle d'or 6) : simulé, calculé sur une courbe officielle,
 * réel différé d'un fournisseur, ou taux officiel ; « Synthétique » si son historique l'est.
 */
export function OverviewBadge({
  item,
  isCompact = true,
}: {
  item: OverviewItemResponse;
  isCompact?: boolean;
}) {
  const kind =
    item.kind === "RATE"
      ? "official"
      : item.provider === null
        ? "simulated"
        : item.provider === "OFFICIAL_CURVE"
          ? "computed"
          : "real-delayed";
  return (
    <span className="inline-flex flex-wrap gap-1">
      <DataBadge kind={kind} isCompact={isCompact} />
      {item.hasSyntheticHistory && <DataBadge kind="synthetic" isCompact={isCompact} />}
    </span>
  );
}
