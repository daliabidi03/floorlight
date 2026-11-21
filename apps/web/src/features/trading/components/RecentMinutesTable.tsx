import type { OrderBookResponse } from "@/shared/lib/api/generated/market-engine";
import { formatClock } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { TermLabel } from "@/shared/ui/TermLabel";
import { formatPrice } from "@/features/markets/utils/price-format";
import { SourcesLine } from "@/features/markets/components/SourcesLine";

const CELL = "px-3 py-1.5 text-right font-numeric";

/** Un écart de prix avec son signe : « +0,03 », « -0,02 », « 0,00 ». */
function signedPrice(change: string, tickSize: string): string {
  const written = formatPrice(change.replace(/^-/, ""), tickSize);
  if (Number(change) > 0) return `+${written}`;
  return Number(change) < 0 ? `-${written}` : written;
}

/**
 * Les dernières minutes de cotation (EXT-75) : les transactions une à une sont payantes ; la
 * minute est ce que publie le fil des prix, avec sa source. Pas de volume par minute : en réel
 * différé, le fournisseur donne le volume cumulé de la séance, pas celui de la minute.
 */
export function RecentMinutesTable({ book }: { book: OrderBookResponse }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  if (book.minutes.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="recent-minutes-title" className="flex flex-col gap-2">
      <h3 id="recent-minutes-title" className="text-sm font-medium text-text">
        <TermLabel label="Dernières minutes de cotation" code="quote-minute" />
      </h3>
      <div className="relative overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Dernières minutes de cotation de {book.symbol}</caption>
          <thead>
            <tr className="border-b border-border text-text-muted">
              <th scope="col" className="px-3 py-2 text-left font-medium">
                Minute
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Prix ({book.currency})
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Écart
              </th>
            </tr>
          </thead>
          <tbody>
            {book.minutes.map((minute) => (
              <tr key={minute.endedAt} className="border-b border-border last:border-0">
                <th scope="row" className="px-3 py-1.5 text-left font-numeric font-normal">
                  {formatClock(minute.endedAt, timezone)}
                </th>
                <td className={CELL}>{formatPrice(minute.price, book.tickSize)}</td>
                <td className={CELL}>
                  {minute.change === null ? (
                    "—"
                  ) : (
                    <ChangeValue
                      ratio={null}
                      text={signedPrice(minute.change, book.tickSize)}
                      direction={Number(minute.change)}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <SourcesLine sources={book.minuteSources} timezone={timezone} isCompact />
    </section>
  );
}
