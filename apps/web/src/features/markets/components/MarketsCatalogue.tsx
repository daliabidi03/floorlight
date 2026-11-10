import { useSearchParams } from "react-router";

import type {
  MarketResponse,
  MarketStatusResponse,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { formatNumber } from "@/shared/i18n/format";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useInstrumentPages } from "../hooks/useInstrumentPages";
import {
  type CatalogueQuery,
  catalogueQueryOf,
  hasFilters,
  searchParamsOf,
} from "../utils/catalogue-query";
import { CatalogueFilterBar } from "./CatalogueFilterBar";
import { InstrumentList } from "./InstrumentList";
import { RealShareLine } from "./RealShareLine";

/** Le texte recherché part au serveur 250 ms après la dernière touche, pas à chaque lettre. */
const TEXT_DELAY_MS = 250;

/**
 * Le catalogue de l'écran Marchés (ADR-016 D9, ADR-022 D10) : filtres dans l'adresse (un lien les
 * partage, la planète y envoie avec « ?place= »), pages filtrées et classées par le serveur, liste
 * virtuelle.
 */
export function MarketsCatalogue({
  marketsByCode,
  feedStatus,
}: {
  marketsByCode: Map<string, MarketResponse>;
  feedStatus: MarketStatusResponse | null;
}) {
  const [search, setSearch] = useSearchParams();
  const query = catalogueQueryOf(search);
  const sentText = useDebouncedValue(query.text, TEXT_DELAY_MS);
  const pages = useInstrumentPages({ ...query, text: sentText });
  const change = (next: CatalogueQuery) => {
    // Un filtre n'est pas une page : il remplace l'adresse sans allonger l'historique
    setSearch(searchParamsOf(next), { replace: true });
  };
  return (
    <section
      aria-labelledby="catalogue-title"
      aria-busy={pages.isRefreshing}
      className="flex flex-col gap-4"
    >
      <h2 id="catalogue-title" className="sr-only">
        Instruments
      </h2>
      <RealShareLine
        realShare={pages.isLoading ? null : pages.realShare}
        isShowingSimulated={query.priceNature === "SIMULATED"}
        onShowSimulated={() => {
          change({ ...query, priceNature: "SIMULATED" });
        }}
      />
      <CatalogueFilterBar
        query={query}
        facets={pages.facets}
        marketsByCode={marketsByCode}
        totalCount={pages.isLoading ? null : pages.totalCount}
        onChange={change}
      />
      {pages.error !== null && (
        <ErrorState
          message={toProblem(pages.error).detail}
          correlationId={toProblem(pages.error).correlationId}
          onRetry={pages.retry}
        />
      )}
      {pages.error === null && !pages.isLoading && pages.totalCount === 0 && (
        <EmptyState
          {...(hasFilters(query)
            ? {
                title: "Aucun instrument ne correspond",
                description:
                  "Essayez un autre mot (un symbole comme KO, un nom comme Airbus) ou retirez un filtre de la barre.",
              }
            : {
                title: "Aucun instrument actif",
                description:
                  "Le catalogue est vide : un administrateur active les instruments dans Administration › Données de marché.",
              })}
        />
      )}
      {pages.error === null && (pages.isLoading || pages.totalCount > 0) && (
        <>
          {/* Hauteur d'une ligne de texte, avant comme après l'arrivée du compte */}
          <p className="min-h-5 text-sm text-text-muted" aria-live="polite">
            {pages.isLoading ? (
              <Skeleton isInline className="h-4 w-28" />
            ) : (
              `${formatNumber(String(pages.totalCount), 0)} ${pages.totalCount > 1 ? "instruments" : "instrument"}`
            )}
          </p>
          <InstrumentList
            isLoading={pages.isLoading}
            instruments={pages.instruments}
            totalCount={pages.totalCount}
            hasNextPage={pages.hasNextPage}
            isFetchingNextPage={pages.isFetchingNextPage}
            onNeedMore={pages.fetchNextPage}
            marketsByCode={marketsByCode}
            feedStatus={feedStatus}
            sort={query.sort}
            onSortChange={(sort) => {
              change({ ...query, sort });
            }}
          />
        </>
      )}
    </section>
  );
}
