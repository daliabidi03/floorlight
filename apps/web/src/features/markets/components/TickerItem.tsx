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
        className="flex min-h-10 items-center gap-2 px-4 whitespace-nowrap hover:bg-surface-2"
      >
        <InstrumentLogo
          logoUrl={instrument.logoUrl}
          name={instrument.name}
          symbol={instrument.symbol}
          size="inline"
        />
        <span className="font-numeric font-medium text-text">{instrument.symbol}</span>{" "}
        {/* Places fixes, calées à gauche : un signe ou un chiffre de plus ne décale rien */}
        <span className="inline-flex min-w-[9ch] font-numeric">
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
