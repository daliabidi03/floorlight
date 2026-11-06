import { Link } from "react-router";

import { LivePrice } from "@/features/markets/components/LivePrice";
import { PriceChange } from "@/features/markets/components/PriceChange";
import { QuoteSourceMark } from "@/features/markets/components/QuoteSourceMark";
import { useInstrumentSheet } from "@/features/markets/hooks/useInstrumentSheet";
import { useLiveQuotes } from "@/features/markets/hooks/useLiveQuotes";
import { Skeleton } from "@/shared/ui/Skeleton";

/**
 * Le vrai cours de l'instrument dont le modèle sert à la démonstration, en direct (ADR-015 D2) :
 * seulement pour un utilisateur connecté qui peut lire les marchés, avec sa source et son délai.
 */
export function ReferenceLiveQuote({ symbol }: { symbol: string }) {
  const { instrument } = useInstrumentSheet(symbol);
  const { quotes, isLoading } = useLiveQuotes([symbol]);
  const live = quotes[symbol];
  if (isLoading || instrument === null) {
    return <Skeleton className="h-10 w-full" />;
  }
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span className="text-text-muted">Le vrai cours, en direct :</span>
      <Link to={`/markets/${symbol}`} className="font-medium text-text underline">
        {instrument.name}
      </Link>
      {live === undefined ? (
        <span className="text-text-muted">pas encore de cotation</span>
      ) : (
        <>
          <LivePrice live={live} tickSize={instrument.tickSize} />
          <span>{instrument.currency}</span>
          <PriceChange quote={live.quote} />
          <QuoteSourceMark
            source={live.quote.source}
            provider={instrument.quoteProvider}
            platformSource={undefined}
          />
        </>
      )}
    </p>
  );
}
