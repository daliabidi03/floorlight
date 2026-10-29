import { Link } from "react-router";

import { LivePrice } from "@/features/markets/components/LivePrice";
import { PriceChange } from "@/features/markets/components/PriceChange";
import { useInstrumentCatalogue } from "@/features/markets/hooks/useInstrumentCatalogue";
import { useLiveQuotes } from "@/features/markets/hooks/useLiveQuotes";
import { EmptyState } from "@/shared/ui/EmptyState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { strongestMoves } from "../utils/market-moves";

/** Les plus fortes variations du jour, en direct (cotations poussées par WebSocket). */
export function StrongestMoves({ count }: { count: number }) {
  const { instruments, isLoading: isCatalogueLoading } = useInstrumentCatalogue();
  const { quotes, isLoading } = useLiveQuotes(instruments.map((instrument) => instrument.symbol));
  if (isCatalogueLoading || isLoading) {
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
            <Link to={`/markets/${live.quote.symbol}`} className="min-w-0 hover:underline">
              <span className="block font-numeric font-medium text-text">{live.quote.symbol}</span>
              <span className="block truncate text-xs text-text-muted">{instrument?.name}</span>
            </Link>
            <span className="flex flex-col items-end gap-0.5">
              <LivePrice live={live} tickSize={instrument?.tickSize ?? "0.01"} />
              <PriceChange quote={live.quote} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
