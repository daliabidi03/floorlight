import type { OrderResponse, PositionResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { trendOf } from "@/shared/lib/trend";
import {
  formatMoney,
  formatPercent,
  formatPlainNumber,
  isCurrencyCode,
} from "@/shared/i18n/format";
import { TrendIcon } from "@/shared/ui/TrendIcon";

import { ORDER_TYPE_LABELS, SIDE_LABELS } from "../utils/labels";

/** Les positions montrées d'un coup d'œil : les plus grandes, au dernier cours. */
const SHOWN_POSITIONS = 6;
const WAITING = new Set(["PENDING", "PARTIALLY_FILLED"]);
const TONE_TEXT = {
  up: "text-gain-text",
  down: "text-loss-text",
  flat: "text-text-muted",
} as const;

function money(value: string | null, currency: string): string {
  if (value === null) {
    return "—";
  }
  return isCurrencyCode(currency)
    ? formatMoney(value, currency)
    : `${formatPlainNumber(value, 2)} ${currency}`;
}

/**
 * Trader sans instrument choisi (EXT-243, A.2 n° 5) : à la place d'un graphique vide, les positions
 * et les ordres en attente du portefeuille actif, avec les données déjà lues par la page. Choisir
 * une position la met dans le ticket.
 */
export function TraderStartPanel({
  portfolioName,
  positions,
  orders,
  onPick,
}: {
  portfolioName: string;
  positions: PositionResponse[];
  orders: OrderResponse[] | null;
  onPick: (symbol: string) => void;
}) {
  const shown = [...positions]
    .sort((first, second) => Number(second.marketValue ?? 0) - Number(first.marketValue ?? 0))
    .slice(0, SHOWN_POSITIONS);
  const waiting = (orders ?? []).filter((order) => WAITING.has(order.status));
  return (
    <section
      aria-labelledby="trader-start"
      className="flex min-w-0 flex-col gap-4 rounded-card border border-border bg-surface-1 p-(--card-padding)"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="trader-start" className="section-label">
          <span className="sr-only">Portefeuille actif : </span>
          {portfolioName}
        </h2>
        <p className="text-xs text-text-muted">Choisissez une position ou un instrument suivi</p>
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-text">Positions</h3>
          {shown.length === 0 ? (
            <p className="mt-2 text-sm text-text-muted">Aucune position ouverte.</p>
          ) : (
            <ul className="mt-1 flex flex-col">
              {shown.map((position) => {
                const ratio =
                  position.unrealizedPnlRatio === null ? null : Number(position.unrealizedPnlRatio);
                const trend = ratio === null ? "flat" : trendOf(ratio);
                return (
                  <li key={position.symbol} className="border-t border-hairline first:border-t-0">
                    <button
                      type="button"
                      onClick={() => {
                        onPick(position.symbol);
                      }}
                      className="flex min-h-10 w-full items-center gap-3 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <span className="w-20 shrink-0 font-numeric text-sm text-text">
                        {position.symbol}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-numeric text-xs text-text-muted">
                        {formatPlainNumber(position.quantity)} ·{" "}
                        {money(position.marketValue, position.currency)}
                      </span>
                      <span
                        className={classNames(
                          "inline-flex items-center gap-1 font-numeric text-xs",
                          TONE_TEXT[trend],
                        )}
                      >
                        <TrendIcon trend={trend} size={10} />
                        {ratio === null ? "—" : formatPercent(ratio)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-text">Ordres en attente</h3>
          {waiting.length === 0 ? (
            <p className="mt-2 text-sm text-text-muted">Aucun ordre en attente.</p>
          ) : (
            <ul className="mt-1 flex flex-col">
              {waiting.slice(0, SHOWN_POSITIONS).map((order) => (
                <li
                  key={order.id}
                  className="flex min-h-10 items-center gap-3 border-t border-hairline text-sm first:border-t-0"
                >
                  <span className="w-20 shrink-0 font-numeric text-text">{order.symbol}</span>
                  <span className="min-w-0 flex-1 truncate text-xs text-text-muted">
                    {SIDE_LABELS[order.side]} · {ORDER_TYPE_LABELS[order.orderType]} ·{" "}
                    {formatPlainNumber(order.remainingQuantity)}
                  </span>
                  {order.limitPrice !== null && (
                    <span className="font-numeric text-xs text-text">
                      {formatPlainNumber(order.limitPrice, 4)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
