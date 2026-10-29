import type { DataSource } from "@/shared/lib/api/generated/market-engine";
import { DataBadge } from "@/shared/ui/DataBadge";

import { DATA_KIND_OF_SOURCE } from "../utils/labels";

/**
 * Origine d'un prix, quand elle diffère du mode affiché pour toute la plateforme (règle d'or 6) :
 * en Réel différé, une obligation reste simulée et le dit.
 */
export function QuoteSourceMark({
  source,
  platformSource,
  isCompact = false,
}: {
  source: DataSource;
  platformSource: DataSource | undefined;
  /** Bandeau des cotations : une place de taille fixe, présente même sans marque, pour que
   * l'apparition d'une marque (repli sur le Simulé) ne décale pas la suite (ADR-013 D13). */
  isCompact?: boolean;
}) {
  const isDifferent = platformSource !== undefined && source !== platformSource;
  if (isCompact) {
    return (
      <span className="inline-flex size-5 shrink-0">
        {isDifferent && <DataBadge kind={DATA_KIND_OF_SOURCE[source]} isCompact />}
      </span>
    );
  }
  return isDifferent ? <DataBadge kind={DATA_KIND_OF_SOURCE[source]} /> : null;
}
