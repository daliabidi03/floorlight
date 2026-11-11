import type { OrderBookResponse } from "@/shared/lib/api/generated/market-engine";
import { formatPlainNumber } from "@/shared/i18n/format";
import { useElementWidth } from "@/shared/lib/use-element-width";
import { formatPrice } from "@/features/markets/utils/price-format";

import { type DepthPoint, depthCurves } from "../utils/order-book";

const FALLBACK_WIDTH = 360;
const HEIGHT = 180;
const MARGIN = { top: 18, right: 8, bottom: 22, left: 8 };

/** Une courbe en marches, de la fourchette vers l'extérieur, fermée sur l'axe. */
function stepArea(
  points: DepthPoint[],
  xOf: (price: number) => number,
  yOf: (quantity: number) => number,
): string {
  const [first] = points;
  if (first === undefined) {
    return "";
  }
  const base = String(yOf(0));
  const steps = points
    .slice(1)
    .map((point) => `H${String(xOf(point.price))} V${String(yOf(point.cumulative))}`)
    .join(" ");
  return `M${String(xOf(first.price))},${base} V${String(yOf(first.cumulative))} ${steps} V${base} Z`;
}

/**
 * Graphique de profondeur (EXT-75) : la quantité cumulée des acheteurs à gauche du dernier prix,
 * des vendeurs à droite. Les deux côtés se nomment aussi en texte (`aria-label`, légende).
 */
export function DepthChart({ book }: { book: OrderBookResponse }) {
  const [ref, width] = useElementWidth<HTMLDivElement>(FALLBACK_WIDTH);
  const { bids, asks } = depthCurves(book);
  const all = [...bids, ...asks];
  if (all.length === 0) {
    return null;
  }
  const low = Math.min(...all.map((point) => point.price));
  const high = Math.max(...all.map((point) => point.price));
  const deepest = Math.max(...all.map((point) => point.cumulative));
  const plotWidth = Math.max(1, width - MARGIN.left - MARGIN.right);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const xOf = (price: number) => MARGIN.left + ((price - low) / (high - low || 1)) * plotWidth;
  const yOf = (quantity: number) => MARGIN.top + plotHeight - (quantity / deepest) * plotHeight;
  const last = Number(book.lastPrice);
  const buyTotal = bids.at(-1)?.cumulative ?? 0;
  const sellTotal = asks.at(-1)?.cumulative ?? 0;
  const label = `Profondeur du carnet simulé : ${formatPlainNumber(buyTotal, 0)} titres à l'achat jusqu'à ${formatPrice(String(low), book.tickSize)} ${book.currency}, ${formatPlainNumber(sellTotal, 0)} à la vente jusqu'à ${formatPrice(String(high), book.tickSize)} ${book.currency}.`;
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
          <path
            d={stepArea(bids, xOf, yOf)}
            fill="var(--gain)"
            fillOpacity={0.18}
            stroke="var(--gain)"
          />
          <path
            d={stepArea(asks, xOf, yOf)}
            fill="var(--loss)"
            fillOpacity={0.18}
            stroke="var(--loss)"
          />
          <line
            x1={xOf(last)}
            x2={xOf(last)}
            y1={MARGIN.top}
            y2={MARGIN.top + plotHeight}
            stroke="var(--text-muted)"
            strokeDasharray="3 3"
          />
          <text x={MARGIN.left} y={12} className="fill-text-muted font-numeric text-[11px]">
            {formatPlainNumber(deepest, 0)}
          </text>
          <text x={MARGIN.left} y={HEIGHT - 4} className="fill-text-muted font-numeric text-[11px]">
            {formatPrice(String(low), book.tickSize)}
          </text>
          <text
            x={xOf(last)}
            y={HEIGHT - 4}
            textAnchor="middle"
            className="fill-text font-numeric text-[11px]"
          >
            {formatPrice(book.lastPrice, book.tickSize)}
          </text>
          <text
            x={width - MARGIN.right}
            y={HEIGHT - 4}
            textAnchor="end"
            className="fill-text-muted font-numeric text-[11px]"
          >
            {formatPrice(String(high), book.tickSize)}
          </text>
        </svg>
      </div>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-gain" />
          acheteurs, cumulés depuis la fourchette
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-loss" />
          vendeurs, cumulés depuis la fourchette
        </span>
      </figcaption>
    </figure>
  );
}
