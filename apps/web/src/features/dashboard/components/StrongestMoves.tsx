import { Link } from "react-router";

import { LivePrice } from "@/features/markets/components/LivePrice";
import { PriceChange } from "@/features/markets/components/PriceChange";
import { QuoteSourceMark } from "@/features/markets/components/QuoteSourceMark";
import { SymbolLogo } from "@/features/markets/components/SymbolLogo";
import { useInstrumentCatalogue } from "@/features/markets/hooks/useInstrumentCatalogue";
import { useLiveQuotes } from "@/features/markets/hooks/useLiveQuotes";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { toProblem } from "@/shared/lib/api/problem";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useStrongestMoveCandidates } from "../hooks/useStrongestMoves";
import { strongestMoves } from "../utils/market-moves";

/**
 * Les plus fortes variations du jour, en direct : core-api choisit les candidats sur tout le
 * catalogue, le WebSocket tient leurs cotations à jour.
 */
export function StrongestMoves({ count }: { count: number }) {
  const { instruments, isLoading: isCatalogueLoading } = useInstrumentCatalogue();
  const candidates = useStrongestMoveCandidates(count);
  const { quotes, isLoading } = useLiveQuotes(candidates.symbols);
  const platformSource = useMarketFeedStatus().status?.source;
  if (candidates.error !== null) {
    const problem = toProblem(candidates.error);
    return (
      <ErrorState
        message={problem.detail}
        correlationId={problem.correlationId}
        onRetry={candidates.retry}
      />
    );
  }
  if (isCatalogueLoading || candidates.isLoading || isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }
  const moves = strongestMoves(quotes, count);
  if (moves.length === 0) {
    return (
      <EmptyState
        title="Aucune cotation pour l'instant"
        description="Les variations apparaîtront avec les premières cotations du moteur de marché."
      />
    );
  }
  const instrumentOf = new Map(instruments.map((instrument) => [instrument.symbol, instrument]));
  return (
    <ul
      aria-label="Plus fortes variations du jour"
      className="flex flex-col divide-y divide-border"
    >
      {moves.map((live) => {
        const instrument = instrumentOf.get(live.quote.symbol);
        return (
          <li
            key={live.quote.symbol}
            className="flex items-center justify-between gap-3 py-2 text-sm"
          >
            <Link
              to={`/markets/${live.quote.symbol}`}
              className="flex min-w-0 items-center gap-2 hover:underline"
            >
              <SymbolLogo
                symbol={live.quote.symbol}
                size="row"
                {...(instrument === undefined ? {} : { name: instrument.name })}
              />
              <span className="min-w-0">
                <span className="block font-numeric font-medium text-text">
                  {live.quote.symbol}
                </span>
                <span className="block truncate text-xs text-text-muted">{instrument?.name}</span>
              </span>
            </Link>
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
          </li>
        );
      })}
    </ul>
  );
}
