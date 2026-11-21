import { formatDateTime, formatNumber } from "@/shared/i18n/format";
import type { MarketResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useSurfaceClasses } from "@/shared/lib/surface";

import { ASSET_CLASS_LABELS, ASSET_CLASSES } from "../utils/labels";
import { type CatalogueTotals, marketsOverviewOf } from "../utils/markets-overview";
import { OverviewFigure } from "./OverviewFigure";
import { RealShareKpi } from "./RealShareKpi";

const WAITING = "—";

function count(value: number, isLoading: boolean): string {
  return isLoading ? WAITING : formatNumber(String(value), 0);
}

/**
 * Vue d'ensemble des marchés (EXT-226, EXT-231) : une rangée de chiffres lus dans les totaux du
 * catalogue (une page d'une ligne) et la liste des places, jamais dans les 1 105 instruments :
 * instruments, une case par classe d'actifs, valeurs réelles, places en séance.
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
  const surface = useSurfaceClasses();
  const isCatalogueLoading = totals === null;
  const overview = marketsOverviewOf(
    totals ?? { instrumentCount: 0, assetClasses: [], sectors: [], realShare: null },
    markets,
  );
  return (
    <section aria-labelledby="vue-ensemble-marches" className={classNames("rounded-card", surface)}>
      <h2 id="vue-ensemble-marches" className="sr-only">
        Vue d'ensemble des marchés
      </h2>
      <dl className="grid grid-cols-2 divide-border sm:grid-cols-4 xl:grid-cols-8 xl:divide-x">
        <OverviewFigure
          label="Instruments"
          value={count(overview.instrumentCount, isCatalogueLoading)}
          context={isCatalogueLoading ? WAITING : `${String(overview.sectorCount)} secteurs`}
        />
        {ASSET_CLASSES.map((assetClass) => (
          <OverviewFigure
            key={assetClass}
            label={ASSET_CLASS_LABELS[assetClass].plural}
            value={count(overview.countsByClass[assetClass], isCatalogueLoading)}
            {...(assetClass === "INDEX" ? { context: "Suivis, non négociables" } : {})}
          />
        ))}
        <RealShareKpi realShare={totals?.realShare ?? null} />
        <OverviewFigure
          label="Places en séance"
          value={
            isMarketsLoading
              ? WAITING
              : `${String(overview.openPlaceCount)} / ${String(overview.placeCount)}`
          }
          context={
            isMarketsLoading
              ? WAITING
              : overview.nextSession === null
                ? "Toutes en séance"
                : `Prochaine : ${overview.nextSession.name}, ${formatDateTime(overview.nextSession.at, timezone)}`
          }
        />
      </dl>
    </section>
  );
}
