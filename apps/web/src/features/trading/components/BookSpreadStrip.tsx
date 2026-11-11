import type { OrderBookResponse } from "@/shared/lib/api/generated/market-engine";
import { formatRate } from "@/shared/i18n/format";
import { TermLabel } from "@/shared/ui/TermLabel";
import { formatPrice } from "@/features/markets/utils/price-format";

import { formatModelPrice, spreadRatio } from "../utils/order-book";

const ITEM = "flex flex-col gap-0.5 rounded-card border border-border px-3 py-2";

/** La fourchette en direct (EXT-75) : bid, ask et leur écart autour du dernier cours. */
export function BookSpreadStrip({ book }: { book: OrderBookResponse }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <div className={ITEM}>
        <dt className="text-xs text-text-muted">
          <TermLabel label="Bid" code="order-side" />
        </dt>
        <dd className="font-numeric text-gain-text">{formatModelPrice(book.bid, book.tickSize)}</dd>
      </div>
      <div className={ITEM}>
        <dt className="text-xs text-text-muted">Dernier cours</dt>
        <dd className="font-numeric text-text">{formatPrice(book.lastPrice, book.tickSize)}</dd>
      </div>
      <div className={ITEM}>
        <dt className="text-xs text-text-muted">Ask</dt>
        <dd className="font-numeric text-loss-text">{formatModelPrice(book.ask, book.tickSize)}</dd>
      </div>
      <div className={ITEM}>
        <dt className="text-xs text-text-muted">
          <TermLabel label="Fourchette" code="bid-ask-spread" />
        </dt>
        <dd className="font-numeric text-text">
          {formatModelPrice(book.spread, book.tickSize)} {book.currency}{" "}
          <span className="text-text-muted">({formatRate(spreadRatio(book), 2)})</span>
        </dd>
      </div>
    </dl>
  );
}
