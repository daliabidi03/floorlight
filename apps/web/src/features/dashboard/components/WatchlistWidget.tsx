import { Search, X } from "lucide-react";
import { Link } from "react-router";

import { LivePrice } from "@/features/markets/components/LivePrice";
import { PriceChange } from "@/features/markets/components/PriceChange";
import { QuoteSourceMark } from "@/features/markets/components/QuoteSourceMark";
import { useInstrumentCatalogue } from "@/features/markets/hooks/useInstrumentCatalogue";
import { useLiveQuotes } from "@/features/markets/hooks/useLiveQuotes";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { useWatchlist } from "@/features/markets/hooks/useWatchlist";
import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";
import { SymbolLogo } from "@/features/markets/components/SymbolLogo";

/**
 * Ma liste de suivi (EXT-42) : les instruments que je suis, au dernier cours et à la variation du
 * jour, en direct. Un instrument s'ajoute depuis sa fiche (« Suivre ») et se retire ici.
 */
export function WatchlistWidget({ title }: { title: string }) {
  const watchlist = useWatchlist();
  const items = watchlist.watchlist?.items ?? [];
  const { instruments } = useInstrumentCatalogue();
  const { quotes } = useLiveQuotes(items.map((item) => item.symbol));
  const platformSource = useMarketFeedStatus().status?.source;
  const instrumentOf = new Map(instruments.map((instrument) => [instrument.symbol, instrument]));
  return (
    <Card
      title={title}
      description="Les instruments que vous suivez, au dernier cours et à la variation du jour, en direct."
      actions={
        <Link to="/markets" className="text-sm font-medium text-accent-text underline">
          Ajouter depuis les marchés
        </Link>
      }
    >
      {watchlist.error !== null && watchlist.watchlist === null && (
        <ErrorState message={toProblem(watchlist.error).detail} onRetry={watchlist.retry} />
      )}
      {watchlist.isLoading && <Skeleton className="h-48 w-full" />}
      {watchlist.changeProblem !== null && (
        <Notice tone="warning" title="Liste non modifiée">
          {watchlist.changeProblem}
        </Notice>
      )}
      {watchlist.watchlist !== null && items.length === 0 && (
        <EmptyState
          title="Aucun instrument suivi"
          description="Ouvrez la fiche d'un instrument et choisissez « Suivre » : il apparaîtra ici, en direct."
          action={
            <ButtonLink to="/markets" icon={<Search size={16} aria-hidden="true" />}>
              Parcourir les marchés
            </ButtonLink>
          }
        />
      )}
      {watchlist.watchlist !== null && items.length > 0 && (
        <p className="text-sm text-text-muted">
          {items.length} sur {watchlist.watchlist.limit} instruments suivis.
        </p>
      )}
      {items.length > 0 && (
        <ul aria-label="Instruments suivis" className="flex flex-col divide-y divide-border">
          {items.map((item) => {
            const live = quotes[item.symbol];
            const instrument = instrumentOf.get(item.symbol);
            return (
              <li
                key={item.symbol}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <Link
                  to={`/markets/${item.symbol}`}
                  className="flex min-w-0 items-center gap-2 hover:underline"
                >
                  <SymbolLogo
                    symbol={item.symbol}
                    {...(item.name === null ? {} : { name: item.name })}
                  />
                  <span className="min-w-0">
                    <span className="block font-numeric font-medium text-text">{item.symbol}</span>
                    <span className="block truncate text-xs text-text-muted">
                      {item.name ?? "Retiré du catalogue"}
                    </span>
                  </span>
                </Link>
                <span className="flex items-center gap-3">
                  {live === undefined ? (
                    <span className="text-text-muted">Pas encore de cours</span>
                  ) : (
                    <span className="flex flex-col items-end gap-0.5">
                      <span className="inline-flex items-center gap-1">
                        <QuoteSourceMark
                          source={live.quote.source}
                          provider={instrument?.quoteProvider}
                          platformSource={platformSource}
                        />
                        <LivePrice live={live} tickSize={instrument?.tickSize ?? "0.01"} />
                      </span>
                      <PriceChange quote={live.quote} />
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      watchlist.unwatch(item.symbol);
                    }}
                    disabled={watchlist.isChanging}
                    className="inline-flex size-8 items-center justify-center rounded-md text-text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
                  >
                    <X size={16} aria-hidden="true" />
                    <span className="sr-only">Ne plus suivre {item.symbol}</span>
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
