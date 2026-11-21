import { Building2, Clock3, Layers } from "lucide-react";

import { formatDateTime, formatNumber } from "@/shared/i18n/format";
import type { MarketResponse } from "@/shared/lib/api/generated/market-engine";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { KpiCard } from "@/shared/ui/KpiCard";

import { type CatalogueTotals, marketsOverviewOf } from "../utils/markets-overview";
import { RealShareKpi } from "./RealShareKpi";

const WAITING = "—";

function count(value: number, isLoading: boolean): string {
  return isLoading ? WAITING : formatNumber(String(value), 0);
}

/**
 * Vue d'ensemble des marchés (EXT-226) : quatre cases de même taille, lues dans les totaux du
 * catalogue (une page d'une ligne) et la liste des places ; jamais dans les 1 105 instruments.
 */
export function MarketsOverview({
  totals,
  markets,
  isMarketsLoading,
}: {
  totals: CatalogueTotals | null;
  markets: readonly MarketResponse[];
  isMarketsLoading: boolean;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const isCatalogueLoading = totals === null;
  const overview = marketsOverviewOf(
    totals ?? { instrumentCount: 0, assetClasses: [], sectors: [], realShare: null },
    markets,
  );
  return (
    <section aria-labelledby="vue-ensemble-marches">
      <h2 id="vue-ensemble-marches" className="sr-only">
        Vue d'ensemble des marchés
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          label="Instruments"
          value={count(overview.instrumentCount, isCatalogueLoading)}
          icon={<Layers size={18} />}
          context={
            isCatalogueLoading
              ? WAITING
              : `dont ${formatNumber(String(overview.indexCount), 0)} indices`
          }
        />
        <KpiCard
          label="Actions"
          value={count(overview.equityCount, isCatalogueLoading)}
          icon={<Building2 size={18} />}
          context={
            isCatalogueLoading
              ? WAITING
              : `${formatNumber(String(overview.sectorCount), 0)} secteurs`
          }
        />
        <KpiCard
          label="Places en séance"
          value={
            isMarketsLoading
              ? WAITING
              : `${String(overview.openPlaceCount)} / ${String(overview.placeCount)}`
          }
          icon={<Clock3 size={18} />}
          iconTone="warning"
          context={
            isMarketsLoading
              ? WAITING
              : overview.nextSession === null
                ? "Toutes en séance"
                : `Prochaine : ${overview.nextSession.name}, ${formatDateTime(overview.nextSession.at, timezone)}`
          }
        />
        <RealShareKpi realShare={totals?.realShare ?? null} />
      </div>
    </section>
  );
}
