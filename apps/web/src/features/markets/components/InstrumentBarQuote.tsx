import { formatTime } from "@/shared/i18n/format";
import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";

import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { DataBadge } from "@/shared/ui/DataBadge";

import { useLiveQuotes } from "../hooks/useLiveQuotes";
import { useMarketFeedStatus } from "../hooks/useMarketFeedStatus";
import { LivePrice } from "./LivePrice";
import { PriceChange } from "./PriceChange";
import { QuoteSourceMark } from "./QuoteSourceMark";
import { DATA_KIND_OF_SOURCE } from "../utils/labels";
import { priceUnitOf } from "../utils/price-unit";

/**
 * Le dernier cours et sa variation, gardés à portée de vue dans la barre d'onglets (EXT-23), et
 * en grand sous le nom dans l'en-tête de la fiche (`isLarge`, EXT-110) : le chiffre clé d'abord,
 * dès le premier écran, téléphone compris.
 */
export function InstrumentBarQuote({
  instrument,
  isLarge = false,
}: {
  /** Une fiche ou une ligne du catalogue : le symbole, le pas, la devise et la source suffisent. */
  instrument: Pick<
    InstrumentSummary,
    "symbol" | "tickSize" | "currency" | "quoteProvider" | "assetClass"
  >;
  isLarge?: boolean;
}) {
  const { quotes } = useLiveQuotes([instrument.symbol]);
  const platformSource = useMarketFeedStatus().status?.source;
  const timezone = usePreferencesStore((state) => state.timezone);
  const live = quotes[instrument.symbol];
  if (live === undefined) {
    return null;
  }
  return (
    <p
      data-instrument-quote={isLarge ? "header" : "bar"}
      className={
        isLarge
          ? "flex flex-wrap items-baseline gap-x-3 gap-y-1 text-base [&_[data-generated-at]]:text-quote"
          : "flex items-baseline gap-2 text-sm"
      }
    >
      <span className="sr-only">Dernier cours</span>
      <LivePrice live={live} tickSize={instrument.tickSize} />
      <span className="text-xs text-text-muted">{priceUnitOf(instrument)}</span>
      <PriceChange quote={live.quote} />
      {!isLarge && (
        <QuoteSourceMark
          source={live.quote.source}
          provider={instrument.quoteProvider}
          platformSource={platformSource}
          isCompact
        />
      )}
      {/* L'heure et la source à côté du cours, sur l'en-tête de la fiche (audit de design) */}
      {isLarge && (
        <span className="inline-flex items-center gap-2 text-xs text-text-muted">
          <time dateTime={live.quote.generatedAt} className="font-numeric">
            {formatTime(new Date(live.quote.generatedAt), timezone)}
          </time>
          <DataBadge kind={DATA_KIND_OF_SOURCE[live.quote.source]} />
        </span>
      )}
    </p>
  );
}
