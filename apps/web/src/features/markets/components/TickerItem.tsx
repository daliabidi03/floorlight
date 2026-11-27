import { memo } from "react";
import { Link } from "react-router";

import type { DataSource, InstrumentSummary } from "@/shared/lib/api/generated/market-engine";

import type { LiveQuote } from "../api/quote-store";
import { InstrumentLogo } from "./InstrumentLogo";
import { LivePrice } from "./LivePrice";
import { PriceChange } from "./PriceChange";
import { QuoteSourceMark } from "./QuoteSourceMark";

/** Un instrument du bandeau : mémorisé, il ne se redessine que pour sa propre cotation. */
export const TickerItem = memo(function TickerItem({
  instrument,
  live,
  isRepeat,
  platformSource,
}: {
  instrument: InstrumentSummary;
  live: LiveQuote;
  isRepeat: boolean;
  platformSource: DataSource | undefined;
}) {
  return (
    <li>
      <Link
        to={`/markets/${instrument.symbol}`}
        tabIndex={isRepeat ? -1 : undefined}
        className="flex min-h-[calc(1.75rem-1px)] items-center gap-2 px-4 text-[0.8125rem] whitespace-nowrap hover:bg-surface-2"
      >
        {/* Les logos (EXT-65), adoucis : leur disque blanc ne doit pas être le point le plus clair */}
        <span className="inline-flex brightness-[0.82]">
          <InstrumentLogo
            logoUrl={instrument.logoUrl}
            name={instrument.name}
            symbol={instrument.symbol}
            size="inline"
          />
        </span>
        <span className="font-numeric font-medium text-text">{instrument.symbol}</span>{" "}
        {/* Places fixes : un signe ou un chiffre de plus ne décale rien. Le prix en gris, dans une
            place serrée, reste près de son symbole et de sa variation (bandeau calme, EXT-236-R2) */}
        <span className="inline-flex min-w-[7ch] font-numeric text-text-muted">
          <LivePrice live={live} tickSize={instrument.tickSize} />
        </span>{" "}
        <span className="inline-flex min-w-[10ch] font-numeric">
          <PriceChange quote={live.quote} />
        </span>
        <QuoteSourceMark
          source={live.quote.source}
          provider={instrument.quoteProvider}
          platformSource={platformSource}
          isCompact
        />
      </Link>
    </li>
  );
});
