import type { InstrumentDetail } from "@/shared/lib/api/generated/market-engine";

import { useLiveQuotes } from "../hooks/useLiveQuotes";
import { useMarketFeedStatus } from "../hooks/useMarketFeedStatus";
import { LivePrice } from "./LivePrice";
import { PriceChange } from "./PriceChange";
import { QuoteSourceMark } from "./QuoteSourceMark";

/** Le dernier cours et sa variation, gardés à portée de vue dans la barre d'onglets (EXT-23). */
export function InstrumentBarQuote({ instrument }: { instrument: InstrumentDetail }) {
  const { quotes } = useLiveQuotes([instrument.symbol]);
  const platformSource = useMarketFeedStatus().status?.source;
  const live = quotes[instrument.symbol];
  if (live === undefined) {
    return null;
  }
  return (
    <p className="flex items-baseline gap-2 text-sm">
      <span className="sr-only">Dernier cours</span>
      <LivePrice live={live} tickSize={instrument.tickSize} />
      <span className="text-xs text-text-muted">{instrument.currency}</span>
      <PriceChange quote={live.quote} />
      <QuoteSourceMark
        source={live.quote.source}
        provider={instrument.quoteProvider}
        platformSource={platformSource}
        isCompact
      />
    </p>
  );
}
