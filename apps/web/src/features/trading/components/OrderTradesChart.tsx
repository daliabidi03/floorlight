import type { PositionTradeResponse } from "@/shared/lib/api/generated/core-api";
import { useGetCandles } from "@/shared/lib/api/generated/market-engine";
import { formatDate } from "@/shared/i18n/format";
import { useElementWidth } from "@/shared/lib/use-element-width";
import { useNow } from "@/shared/lib/use-now";
import { formatPrice } from "@/features/markets/utils/price-format";

const FALLBACK_WIDTH = 520;
const HEIGHT = 200;
const MARGIN = { top: 12, right: 12, bottom: 22, left: 12 };
const DAY_MS = 86_400_000;
const ONE_HOUR_MS = 3_600_000;
/** Une position de moins de cinq jours se lit en bougies d'une heure ; au-delà, d'un jour. */
const HOURLY_DAYS = 5;
const MAX_DAILY_CANDLES = 400;
const MARGIN_DAYS = 10;

/**
 * Le cours autour de la position (EXT-76) : chaque entrée (▲) et chaque sortie (▼) à son heure et
 * à son prix ; l'ordre étudié est entouré. Le sens se lit à la forme, pas à la seule couleur.
 */
export function OrderTradesChart({
  symbol,
  orderId,
  trades,
  tickSize,
}: {
  symbol: string;
  orderId: string;
  trades: PositionTradeResponse[];
  tickSize: string;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>(FALLBACK_WIDTH);
  const now = useNow(ONE_HOUR_MS).getTime();
  const firstAt = trades[0] === undefined ? now : Date.parse(trades[0].executedAt);
  const days = Math.ceil((now - firstAt) / DAY_MS);
  const isHourly = days <= HOURLY_DAYS;
  const candles = useGetCandles(symbol, {
    timeframe: isHourly ? "H1" : "D1",
    limit: isHourly ? 24 * (HOURLY_DAYS + 1) : Math.min(MAX_DAILY_CANDLES, days + MARGIN_DAYS),
  });
  const points = candles.data?.status === 200 ? candles.data.data.candles : [];
  if (points.length < 2) {
    return <div ref={ref} className="h-[200px]" aria-hidden="true" />;
  }
  const times = points.map((point) => Date.parse(point.time));
  const prices = [
    ...points.map((point) => Number(point.close)),
    ...trades.map((trade) => Number(trade.price)),
  ];
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const start = times[0] ?? 0;
  const end = Math.max(times.at(-1) ?? 1, ...trades.map((trade) => Date.parse(trade.executedAt)));
  const plotWidth = Math.max(1, width - MARGIN.left - MARGIN.right);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const xOf = (time: number) => MARGIN.left + ((time - start) / (end - start || 1)) * plotWidth;
  const yOf = (price: number) =>
    MARGIN.top + plotHeight - ((price - low) / (high - low || 1)) * plotHeight;
  const line = points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"}${String(xOf(times[index] ?? start))},${String(yOf(Number(point.close)))}`,
    )
    .join(" ");
  const label = `Cours de ${symbol} du ${formatDate(new Date(start))} au ${formatDate(new Date(end))}, avec ${String(trades.length)} entrées et sorties de la position.`;
  return (
    <figure className="flex flex-col gap-2">
      <div ref={ref} className="w-full">
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={label}
          className="block max-w-full"
        >
          <path d={line} fill="none" stroke="var(--chart-1)" strokeWidth={1.5} />
          {trades.map((trade) => {
            const x = xOf(Date.parse(trade.executedAt));
            const y = yOf(Number(trade.price));
            const isBuy = trade.side === "BUY";
            const isStudied = trade.orderId === orderId;
            return (
              <g key={trade.executionId}>
                {isStudied && (
                  <circle cx={x} cy={y} r={10} fill="none" stroke="var(--text)" strokeWidth={1.5} />
                )}
                <path
                  d={
                    isBuy
                      ? `M${String(x)},${String(y - 6)} l6,10 h-12 Z`
                      : `M${String(x)},${String(y + 6)} l6,-10 h-12 Z`
                  }
                  fill={isBuy ? "var(--gain)" : "var(--loss)"}
                />
              </g>
            );
          })}
          <text x={MARGIN.left} y={HEIGHT - 4} className="fill-text-muted font-numeric text-[11px]">
            {formatDate(new Date(start))}
          </text>
          <text
            x={width - MARGIN.right}
            y={HEIGHT - 4}
            textAnchor="end"
            className="fill-text-muted font-numeric text-[11px]"
          >
            {formatPrice(String(low), tickSize)} – {formatPrice(String(high), tickSize)}
          </text>
        </svg>
      </div>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
        <span>▲ entrée (achat)</span>
        <span>▼ sortie (vente)</span>
        <span>◯ l'ordre étudié</span>
        <span>bougies {isHourly ? "d'une heure" : "d'un jour"}</span>
      </figcaption>
    </figure>
  );
}
