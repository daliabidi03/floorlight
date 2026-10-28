import { useState } from "react";

import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Tabs } from "@/shared/ui/Tabs";
import { TextField } from "@/shared/ui/TextField";

import { useInstrumentCatalogue } from "../hooks/useInstrumentCatalogue";
import { useLiveQuotes } from "../hooks/useLiveQuotes";
import { useMarketFeedStatus } from "../hooks/useMarketFeedStatus";
import { useMarketStatuses } from "../hooks/useMarketStatuses";
import { ASSET_CLASS_LABELS, ASSET_CLASSES } from "../utils/labels";
import { filterInstruments } from "../utils/search";
import { DataModeBadge } from "./DataModeBadge";
import { InstrumentsTable } from "./InstrumentsTable";
import { MacroIndicatorsCard } from "./MacroIndicatorsCard";
import { NewsCard } from "./NewsCard";

/**
 * Marchés (UI-06, OBJ-02, OBJ-03, TRD-01) : les instruments des 4 classes d'actifs et leurs
 * places, les actualités, puis les indicateurs macroéconomiques des zones de leurs devises.
 */
export function MarketsPage() {
  const catalogue = useInstrumentCatalogue();
  const markets = useMarketStatuses();
  const { quotes } = useLiveQuotes(catalogue.instruments.map((instrument) => instrument.symbol));
  const { status } = useMarketFeedStatus();
  const [query, setQuery] = useState("");

  const marketsByCode = new Map(markets.markets.map((market) => [market.code, market]));
  const found = filterInstruments(catalogue.instruments, query);
  const error = catalogue.error ?? markets.error;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <header>
        <h1 className="text-2xl">Marchés</h1>
        <p className="mt-2 text-text-muted">
          Actions, obligations, matières premières et devises, cotées sur{" "}
          {markets.markets.length > 0 ? markets.markets.length : "plusieurs"} places, chacune avec
          son fuseau horaire et ses heures de séance. Ouvrez un instrument pour voir sa fiche ;
          Ctrl+K le retrouve depuis n'importe quel écran.
        </p>
      </header>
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
        {status !== null && (
          <p className="flex items-center gap-2 text-sm text-text-muted">
            Prix en direct <DataModeBadge status={status} />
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
        <Tabs
          label="Classes d'actifs"
          items={[
            {
              value: "ALL",
              label: `Tous (${String(found.length)})`,
              content: (
                <InstrumentsTable
                  caption="Tous les instruments"
                  instruments={found}
                  marketsByCode={marketsByCode}
                  quotes={quotes}
                />
              ),
            },
            ...ASSET_CLASSES.map((assetClass) => {
              const ofClass = found.filter((instrument) => instrument.assetClass === assetClass);
              const label = ASSET_CLASS_LABELS[assetClass].plural;
              return {
                value: assetClass,
                label: `${label} (${String(ofClass.length)})`,
                content: (
                  <InstrumentsTable
                    caption={label}
                    instruments={ofClass}
                    marketsByCode={marketsByCode}
                    quotes={quotes}
                  />
                ),
              };
            }),
          ]}
        />
      )}
      <NewsCard
        title="Actualités financières"
        description="Derniers communiqués des banques centrales des devises cotées, et titres de Yahoo Finance sur les instruments du catalogue."
      />
      <MacroIndicatorsCard />
    </div>
  );
}
