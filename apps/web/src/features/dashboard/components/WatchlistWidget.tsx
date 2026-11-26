import { Search, X } from "lucide-react";
import { Link } from "react-router";

import { LivePrice } from "@/features/markets/components/LivePrice";
import { PriceChange } from "@/features/markets/components/PriceChange";
import { WeekCurve } from "@/features/markets/components/WeekCurve";
import { QuoteSourceMark } from "@/features/markets/components/QuoteSourceMark";
import { useInstrumentCatalogue } from "@/features/markets/hooks/useInstrumentCatalogue";
import { useLiveQuotes } from "@/features/markets/hooks/useLiveQuotes";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { useMarketStatuses } from "@/features/markets/hooks/useMarketStatuses";
import { useWatchlist } from "@/features/markets/hooks/useWatchlist";
import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";
import { SymbolLogo } from "@/features/markets/components/SymbolLogo";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { CardRow } from "@/shared/ui/CardRow";

import { WidgetSurface } from "./WidgetSurface";

/**
 * Ma liste de suivi (EXT-42) : les instruments que je suis, au dernier cours et à la variation du
 * jour, en direct. Un instrument s'ajoute depuis sa fiche (« Suivre ») et se retire ici. Au Poste
 * de commande, c'est un onglet du panneau « Activité » (EXT-211).
 */
export function WatchlistWidget({
  title,
  isInPanel = false,
}: {
  title: string;
  isInPanel?: boolean;
}) {
  const watchlist = useWatchlist();
  const items = watchlist.watchlist?.items ?? [];
  const { instruments, isLoading: isCatalogueLoading } = useInstrumentCatalogue();
  const { quotes } = useLiveQuotes(items.map((item) => item.symbol));
  const platformSource = useMarketFeedStatus().status?.source;
  const instrumentOf = new Map(instruments.map((instrument) => [instrument.symbol, instrument]));
  const { markets } = useMarketStatuses();
  const marketNames = new Map(markets.map((market) => [market.code, market.name]));
  return (
    <WidgetSurface
      isInPanel={isInPanel}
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
        <CardRow label="Instruments suivis">
          {items.map((item) => {
            const live = quotes[item.symbol];
            const instrument = instrumentOf.get(item.symbol);
            return (
              <li
                key={item.symbol}
                className="relative flex w-56 shrink-0 snap-start flex-col gap-3 rounded-card border border-border bg-surface-1 p-4 text-sm"
              >
                <Link
                  to={`/markets/${item.symbol}`}
                  className="flex min-w-0 items-center gap-3 pr-8 hover:underline"
                >
                  <SymbolLogo
                    symbol={item.symbol}
                    size="row"
                    {...(item.name === null ? {} : { name: item.name })}
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-text">
                      {item.name ?? "Retiré du catalogue"}
                    </span>
                    <span className="block font-numeric text-xs text-text-muted">
                      {item.symbol}
                    </span>
                  </span>
                </Link>
                {instrument !== undefined && (
                  <span className="flex min-w-0 items-center gap-2 text-xs text-text-muted">
                    <span className="shrink-0 rounded-full border border-border px-2 py-0.5">
                      {ASSET_CLASS_LABELS[instrument.assetClass].singular}
                    </span>
                    <span className="truncate">
                      {marketNames.get(instrument.marketCode) ?? instrument.marketCode}
                    </span>
                  </span>
                )}
                {live === undefined ? (
                  <span className="text-text-muted">Pas encore de cours</span>
                ) : isCatalogueLoading ? (
                  // Le cours attend son pas et sa source : son format ne change pas sous les yeux
                  <Skeleton className="h-7 w-28" />
                ) : (
                  <span className="flex items-end justify-between gap-3">
                    <span className="flex flex-col gap-0.5">
                      <span className="inline-flex items-center gap-1 text-lg font-semibold">
                        <QuoteSourceMark
                          source={live.quote.source}
                          provider={instrument?.quoteProvider}
                          platformSource={platformSource}
                        />
                        <LivePrice live={live} tickSize={instrument?.tickSize ?? "0.01"} />
                      </span>
                      <PriceChange quote={live.quote} />
                    </span>
                    <span className="flex flex-col items-end gap-0.5 text-xs text-text-muted">
                      <WeekCurve symbol={item.symbol} width={64} height={28} />7 jours
                    </span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    watchlist.unwatch(item.symbol);
                  }}
                  disabled={watchlist.isChanging}
                  className="absolute top-2 right-2 inline-flex size-8 items-center justify-center rounded-md text-text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
                >
                  <X size={16} aria-hidden="true" />
                  <span className="sr-only">Ne plus suivre {item.symbol}</span>
                </button>
              </li>
            );
          })}
        </CardRow>
      )}
    </WidgetSurface>
  );
}
