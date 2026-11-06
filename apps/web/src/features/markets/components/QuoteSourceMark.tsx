import type { DataSource, QuoteProvider } from "@/shared/lib/api/generated/market-engine";
import { DataBadge } from "@/shared/ui/DataBadge";

import { DATA_KIND_OF_SOURCE, quoteDataKind } from "../utils/labels";

/**
 * Origine d'un prix, quand elle diffère du mode affiché pour toute la plateforme (règles d'or 6 et
 * 19) : en Réel différé, une action tunisienne reste simulée et le dit ; le cours de la BCT est
 * officiel.
 */
export function QuoteSourceMark({
  source,
  provider,
  platformSource,
  isCompact = false,
}: {
  source: DataSource;
  provider?: QuoteProvider | null;
  platformSource: DataSource | undefined;
  /** Bandeau des cotations : une place de taille fixe, présente même sans marque, pour que
   * l'apparition d'une marque (repli sur le Simulé) ne décale pas la suite (ADR-013 D13). */
  isCompact?: boolean;
}) {
  const kind = quoteDataKind(source, provider);
  const isDifferent = platformSource !== undefined && kind !== DATA_KIND_OF_SOURCE[platformSource];
  if (isCompact) {
    return (
      <span className="inline-flex size-5 shrink-0">
        {isDifferent && <DataBadge kind={kind} isCompact />}
      </span>
    );
  }
  return isDifferent ? <DataBadge kind={kind} /> : null;
}
