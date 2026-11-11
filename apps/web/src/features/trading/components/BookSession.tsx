import type { OrderBookResponse } from "@/shared/lib/api/generated/market-engine";
import { formatPlainNumber } from "@/shared/i18n/format";
import { DataBadge } from "@/shared/ui/DataBadge";
import { TermLabel } from "@/shared/ui/TermLabel";
import { formatPrice } from "@/features/markets/utils/price-format";
import { quoteDataKind } from "@/features/markets/utils/labels";

/** Les statistiques de la séance (EXT-75) : celles du fil des prix, avec leur vraie origine. */
export function BookSession({ book }: { book: OrderBookResponse }) {
  const { session } = book;
  const rows: {
    label: string;
    code: "open-price" | "day-high" | "day-low" | "previous-close";
    value: string;
  }[] = [
    { label: "Ouverture", code: "open-price", value: session.open },
    { label: "Plus haut", code: "day-high", value: session.high },
    { label: "Plus bas", code: "day-low", value: session.low },
    { label: "Clôture précédente", code: "previous-close", value: session.previousClose },
  ];
  return (
    <section aria-labelledby="book-session-title" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 id="book-session-title" className="text-sm font-medium text-text">
          La séance
        </h3>
        <DataBadge kind={quoteDataKind(book.priceOrigin, book.priceProvider)} />
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2 xl:grid-cols-1">
        {rows.map((row) => (
          <div key={row.code} className="flex items-baseline justify-between gap-2">
            <dt className="text-text-muted">
              <TermLabel label={row.label} code={row.code} />
            </dt>
            <dd className="font-numeric text-text">{formatPrice(row.value, book.tickSize)}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-text-muted">
            <TermLabel label="Volume" code="volume" />
          </dt>
          <dd className="font-numeric text-text">
            {session.volume === 0 ? "non publié" : formatPlainNumber(session.volume, 0)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
