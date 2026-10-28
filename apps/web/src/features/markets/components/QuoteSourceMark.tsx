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
}: {
  source: DataSource;
  platformSource: DataSource | undefined;
}) {
  if (platformSource === undefined || source === platformSource) {
    return null;
  }
  return <DataBadge kind={DATA_KIND_OF_SOURCE[source]} />;
}
