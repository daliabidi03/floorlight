import { X } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";

import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Button } from "@/shared/ui/Button";
import { TextField } from "@/shared/ui/TextField";

import { useInstrumentCatalogue } from "../hooks/useInstrumentCatalogue";
import { useMarketFeedStatus } from "../hooks/useMarketFeedStatus";
import { useMarketStatuses } from "../hooks/useMarketStatuses";
import { filterInstruments } from "../utils/search";
import { DataModeBadge } from "./DataModeBadge";
import { EconomicCalendarCard } from "./EconomicCalendarCard";
import { InstrumentTabs } from "./InstrumentTabs";
import { MacroIndicatorsCard } from "./MacroIndicatorsCard";
import { NewsCard } from "./NewsCard";

/**
 * Marchés (UI-06, OBJ-02, OBJ-03, TRD-01) : les instruments des 4 classes d'actifs et leurs
 * places, les actualités, puis les indicateurs macroéconomiques des zones de leurs devises.
 */
export function MarketsPage() {
  const catalogue = useInstrumentCatalogue();
  const markets = useMarketStatuses();
  const { status } = useMarketFeedStatus();
  const [query, setQuery] = useState("");
  // Une place choisie sur la carte des places (EXT-11) : ses seuls instruments
  const [search, setSearch] = useSearchParams();
  const placeCode = search.get("place");

  const marketsByCode = new Map(markets.markets.map((market) => [market.code, market]));
  const place = placeCode === null ? undefined : marketsByCode.get(placeCode);
  const found = filterInstruments(catalogue.instruments, query).filter(
    (instrument) => placeCode === null || instrument.marketCode === placeCode,
  );
  const error = catalogue.error ?? markets.error;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Marchés"
        description={
          <>
            Actions, obligations, matières premières et devises, cotées sur{" "}
            {markets.markets.length > 0 ? markets.markets.length : "plusieurs"} places, chacune avec
            son fuseau horaire, ses heures de séance et ses jours fériés ; les indices servent de
            points de comparaison et ne se négocient pas. Ouvrez un instrument pour voir sa fiche ;
            Ctrl+K le retrouve depuis n'importe quel écran.
          </>
        }
      />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="w-full max-w-sm">
          <TextField
            label="Rechercher un instrument"
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            placeholder="Symbole ou nom : KO, Airbus, pétrole…"
          />
        </div>
        {placeCode !== null && (
          <p className="flex items-center gap-2 text-sm text-text">
            Place : {place?.name ?? placeCode}
            <Button
              variant="secondary"
              size="sm"
              icon={<X size={16} aria-hidden="true" />}
              onClick={() => {
                setSearch({});
              }}
            >
              Toutes les places
            </Button>
          </p>
        )}
        {status !== null && (
          <p className="flex items-center gap-2 text-sm text-text-muted">
            Prix en direct <DataModeBadge status={status} />
            <InfoBubble code="data-mode" label="Mode des données" />
          </p>
        )}
      </div>
      {(catalogue.isLoading || markets.isLoading) && error === null && (
        <div aria-busy="true">
          <Skeleton className="h-96 w-full" />
        </div>
      )}
      {error !== null && (
        <ErrorState
          message={toProblem(error).detail}
          correlationId={toProblem(error).correlationId}
          onRetry={() => {
            catalogue.retry();
            markets.retry();
          }}
        />
      )}
      {!catalogue.isLoading && !markets.isLoading && error === null && (
        <InstrumentTabs
          instruments={found}
          catalogueSymbols={catalogue.instruments.map((instrument) => instrument.symbol)}
          marketsByCode={marketsByCode}
          feedStatus={status}
        />
      )}
      <NewsCard
        title="Actualités financières"
        description="Titres de 12 éditeurs en français et en anglais : banques centrales, BBC, Financial Times, BRI, AllAfrica, African Manager, et Yahoo Finance pour chaque instrument."
        filterInstruments={catalogue.instruments}
      />
      <EconomicCalendarCard />
      <MacroIndicatorsCard />
    </div>
  );
}
