import { Radar, Star, TrendingDown, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";

import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { classNames } from "@/shared/lib/class-names";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useInstrumentCatalogue } from "../hooks/useInstrumentCatalogue";
import { useLiveQuotes } from "../hooks/useLiveQuotes";
import { useWatchlist } from "../hooks/useWatchlist";
import { MOVERS_COUNT } from "../hooks/useDayMovers";
import { type QuoteRow, QuoteRowList } from "./QuoteRowList";
import { priceUnitOf } from "../utils/price-unit";

/** Au plus cinq instruments suivis ici ; la liste entière est au tableau de bord. */
const WATCHED_SHOWN = 5;

interface MoversState {
  instruments: InstrumentSummary[];
  isLoading: boolean;
  error: Error | null;
  retry: () => void;
}

function rowOf(instrument: InstrumentSummary): QuoteRow {
  return {
    symbol: instrument.symbol,
    name: instrument.name,
    logoUrl: instrument.logoUrl,
    tickSize: instrument.tickSize,
    provider: instrument.quoteProvider,
    currency: priceUnitOf(instrument),
    isTradable: instrument.isTradable,
  };
}

function Section({
  title,
  icon,
  className,
  children,
}: {
  title: string;
  icon: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className={classNames("flex flex-col gap-1", className)}>
      <h3 className="flex items-center gap-2 text-sm font-medium text-text-muted">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

function MoversBody({
  label,
  movers,
  quotes,
  emptyText,
}: {
  label: string;
  movers: MoversState;
  quotes: Parameters<typeof QuoteRowList>[0]["quotes"];
  emptyText: string;
}) {
  if (movers.error !== null) {
    return <ErrorState message={toProblem(movers.error).detail} onRetry={movers.retry} />;
  }
  if (movers.isLoading) {
    return <Skeleton className="h-60 w-full" />;
  }
  if (movers.instruments.length === 0) {
    return <p className="py-2 text-sm text-text-muted">{emptyText}</p>;
  }
  return <QuoteRowList label={label} rows={movers.instruments.map(rowOf)} quotes={quotes} />;
}

/**
 * Veille des marchés (EXT-226), à droite du catalogue : les 5 plus fortes hausses et les 5 plus
 * fortes baisses du jour (tri du serveur), puis ma liste de suivi ; tout en direct. Une liste de
 * suivi vide le dit et mène à la recherche : aucun instrument n'y est mis à ma place (règle 7).
 */
export function MarketIntelligence({
  gainers,
  losers,
  onFindInstrument,
}: {
  gainers: MoversState;
  losers: MoversState;
  onFindInstrument: () => void;
}) {
  const watchlist = useWatchlist();
  const watched = (watchlist.watchlist?.items ?? []).slice(0, WATCHED_SHOWN);
  // Le logo, le pas de cotation et la source des instruments suivis : le catalogue entier, lu
  // seulement s'il y en a (380 Ko, EXT-226)
  const { instruments } = useInstrumentCatalogue(watched.length > 0);
  const instrumentOf = new Map(instruments.map((instrument) => [instrument.symbol, instrument]));
  const watchedRows = watched.map((item) => {
    const instrument = instrumentOf.get(item.symbol);
    return {
      symbol: item.symbol,
      name: item.name ?? "Retiré du catalogue",
      logoUrl: instrument?.logoUrl,
      tickSize: instrument?.tickSize ?? "0.01",
      provider: instrument?.quoteProvider,
      currency: instrument === undefined ? (item.currency ?? undefined) : priceUnitOf(instrument),
      isTradable: instrument?.isTradable ?? true,
    };
  });
  const symbols = [
    ...gainers.instruments.map((item) => item.symbol),
    ...losers.instruments.map((item) => item.symbol),
    ...watched.map((item) => item.symbol),
  ];
  const { quotes } = useLiveQuotes([...new Set(symbols)]);
  return (
    <Card
      title="Veille des marchés"
      icon={<Radar size={18} />}
      description={`Les ${String(MOVERS_COUNT)} plus fortes hausses et baisses depuis la clôture de la veille, classées par le serveur, puis les instruments que vous suivez.`}
      className="flex h-full flex-col"
    >
      {/* Pleine largeur (768 et 1 024 px) : hausses et baisses côte à côte, la liste de suivi dessous ;
          à droite du catalogue, l'une sous l'autre. Une colonne explicite sur téléphone : la piste
          implicite (« auto ») prenait la largeur d'un nom non coupé et débordait de 11 px à 390 px */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-1">
        <Section
          title="Plus fortes hausses"
          icon={<TrendingUp size={16} className="text-gain-text" aria-hidden="true" />}
        >
          <MoversBody
            label="Plus fortes hausses"
            movers={gainers}
            quotes={quotes}
            emptyText="Aucun instrument en hausse depuis la clôture de la veille."
          />
        </Section>
        <Section
          title="Plus fortes baisses"
          icon={<TrendingDown size={16} className="text-loss-text" aria-hidden="true" />}
        >
          <MoversBody
            label="Plus fortes baisses"
            movers={losers}
            quotes={quotes}
            emptyText="Aucun instrument en baisse depuis la clôture de la veille."
          />
        </Section>
        <Section
          title="Liste de suivi"
          icon={<Star size={16} className="text-info-text" aria-hidden="true" />}
        >
          {watchlist.error !== null && watchlist.watchlist === null && (
            <ErrorState message={toProblem(watchlist.error).detail} onRetry={watchlist.retry} />
          )}
          {watchlist.isLoading && <Skeleton className="h-24 w-full" />}
          {watchlist.watchlist !== null && watched.length === 0 && (
            <div className="flex flex-col items-start gap-2 py-2">
              <p className="text-sm text-text-muted">Aucun instrument suivi.</p>
              <Button variant="secondary" size="sm" onClick={onFindInstrument}>
                Suivre un instrument
              </Button>
            </div>
          )}
          {watched.length > 0 && (
            <QuoteRowList label="Instruments suivis" rows={watchedRows} quotes={quotes} />
          )}
        </Section>
      </div>
    </Card>
  );
}
