import type { OverviewItemResponse } from "@/shared/lib/api/generated/market-engine";
import { DataBadge } from "@/shared/ui/DataBadge";

import { dataKindsOf } from "../utils/overview";

/** Ce que vaut un chiffre du résumé (règle d'or 6), en badges : voir `dataKindsOf`. */
export function OverviewBadge({
  item,
  isCompact = true,
}: {
  item: OverviewItemResponse;
  isCompact?: boolean;
}) {
  return (
    <span className="inline-flex shrink-0 gap-1">
      {dataKindsOf(item).map((kind) => (
        <DataBadge key={kind} kind={kind} isCompact={isCompact} />
      ))}
    </span>
  );
}
