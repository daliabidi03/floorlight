import { Link } from "react-router";

import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";

import { useLiveQuote } from "../hooks/useLiveQuotes";
import { LivePrice } from "./LivePrice";
import { PriceChange } from "./PriceChange";

/** Un instrument du bandeau : ne se redessine que pour sa propre cotation. */
export function TickerItem({
  instrument,
  isRepeat,
}: {
  instrument: InstrumentSummary;
  isRepeat: boolean;
}) {
  const live = useLiveQuote(instrument.symbol);
  if (live === undefined) {
    return null;
  }
  return (
    <li>
      <Link
        to={`/markets/${instrument.symbol}`}
        tabIndex={isRepeat ? -1 : undefined}
        className="flex min-h-10 items-center gap-2 px-4 whitespace-nowrap hover:bg-surface-2"
      >
        <span className="font-numeric font-medium text-text">{instrument.symbol}</span>{" "}
        <LivePrice live={live} tickSize={instrument.tickSize} /> <PriceChange quote={live.quote} />
      </Link>
    </li>
  );
}
