import { ArrowDownRight, ArrowUpRight, Clock3, ListChecks } from "lucide-react";

import { formatDateTime, formatNumber } from "@/shared/i18n/format";
import type { ExecutionHistoryItemResponse } from "@/shared/lib/api/generated/core-api";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { KpiCard } from "@/shared/ui/KpiCard";

const WAITING = "—";

function count(value: number | null): string {
  return value === null ? WAITING : formatNumber(String(value), 0);
}

/**
 * Les quatre chiffres de l'historique (EXT-229), avec les filtres de la page, et chaque case le
 * dit : nombre de transactions, achats, ventes, dernière exécution. Aucun montant n'est additionné :
 * chaque transaction est dans la devise de cotation de son instrument (ADR-101 D11).
 */
export function HistoryKpis({
  totalCount,
  buyCount,
  sellCount,
  latest,
  isFiltered,
  isLoading,
}: {
  totalCount: number;
  buyCount: number | null;
  sellCount: number | null;
  latest: ExecutionHistoryItemResponse | null;
  isFiltered: boolean;
  isLoading: boolean;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const scope = isFiltered ? "Avec vos filtres" : "Toute la période";
  return (
    <section aria-label="Chiffres de l'historique">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          label="Transactions"
          icon={<ListChecks size={18} />}
          value={isLoading ? WAITING : count(totalCount)}
          context={scope}
        />
        <KpiCard
          label="Achats"
          icon={<ArrowUpRight size={18} />}
          iconTone="gain"
          value={count(buyCount)}
          context={scope}
        />
        <KpiCard
          label="Ventes"
          icon={<ArrowDownRight size={18} />}
          iconTone="loss"
          value={count(sellCount)}
          context={scope}
        />
        <KpiCard
          label="Dernière exécution"
          icon={<Clock3 size={18} />}
          iconTone="neutral"
          value={latest === null ? WAITING : latest.symbol}
          context={latest === null ? scope : formatDateTime(latest.executedAt, timezone)}
        />
      </div>
    </section>
  );
}
