import { portfolioName } from "@/features/portfolios/utils/portfolio-label";
import type {
  OrderResponse,
  PortfolioResponse,
  PositionResponse,
} from "@/shared/lib/api/generated/core-api";
import { formatAmount } from "@/shared/i18n/currencies";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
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
/** Les derniers ordres exécutés montrés, du plus récent au plus ancien. */
const SHOWN_EXECUTED = 4;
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
 * Trader sans instrument choisi (EXT-243, A.2 n° 5) : à la place d'un graphique vide, l'argent du
 * portefeuille actif, ses positions, ses ordres en attente et ses derniers ordres exécutés, avec les
 * données déjà lues par la page (la liste de suivi est juste au-dessus). Choisir une position la
 * met dans le ticket.
 */
export function TraderStartPanel({
  portfolio,
  positions,
  orders,
  onPick,
}: {
  portfolio: PortfolioResponse;
  positions: PositionResponse[];
  orders: OrderResponse[] | null;
  onPick: (symbol: string) => void;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const currency = portfolio.referenceCurrency;
  const executed = (orders ?? [])
    .filter((order) => order.status === "FILLED")
    .sort((first, second) => second.updatedAt.localeCompare(first.updatedAt))
    .slice(0, SHOWN_EXECUTED);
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
          {portfolioName(portfolio.name)}
        </h2>
        <p className="text-xs text-text-muted">Choisissez une position ou un instrument suivi</p>
      </div>
      {/* Ce qui décide d'un ordre : l'argent disponible, d'abord (EXT-243, jury) */}
      <dl className="grid grid-cols-1 divide-y divide-border rounded-field border sm:grid-cols-3 sm:divide-x sm:divide-y-0 border-border bg-surface-2">
        {[
          { label: "Liquidités disponibles", value: formatAmount(portfolio.cash, currency) },
          { label: "Valeur totale", value: formatAmount(portfolio.totalValue, currency) },
          { label: "Investi", value: formatAmount(portfolio.investedValue, currency) },
        ].map((figure) => (
          <div
            key={figure.label}
            className="flex min-w-0 items-baseline justify-between gap-3 px-3 py-2 sm:block"
          >
            <dt className="truncate text-xs text-text-muted">{figure.label}</dt>
            <dd className="font-numeric whitespace-nowrap text-sm text-text">{figure.value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid min-w-0 grid-cols-1 gap-4">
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
        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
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
                    <span className="min-w-14 shrink-0 font-numeric text-text">{order.symbol}</span>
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
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-text">Derniers ordres exécutés</h3>
            {executed.length === 0 ? (
              <p className="mt-2 text-sm text-text-muted">Aucun ordre exécuté pour l'instant.</p>
            ) : (
              <ul className="mt-1 flex flex-col">
                {executed.map((order) => (
                  <li
                    key={order.id}
                    className="flex min-h-10 items-center gap-3 border-t border-hairline text-sm first:border-t-0"
                  >
                    <span className="min-w-14 shrink-0 font-numeric text-text">{order.symbol}</span>
                    <span className="min-w-0 flex-1 text-xs text-text-muted">
                      {SIDE_LABELS[order.side]} · {formatPlainNumber(order.filledQuantity)}
                      {order.averageFillPrice !== null &&
                        ` à ${formatPlainNumber(order.averageFillPrice, 4)}`}
                    </span>
                    <span className="shrink-0 font-numeric text-xs text-text-muted">
                      {formatDateTime(order.updatedAt, timezone)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
