import type { OrderBookResponse } from "@/shared/lib/api/generated/market-engine";
import { formatPlainNumber, formatRate } from "@/shared/i18n/format";
import { decimalsOf, formatPrice } from "@/features/markets/utils/price-format";

/** Une ligne de l'échelle du carnet : un prix, et la quantité de son côté. */
export interface LadderRow {
  key: string;
  price: string;
  /** Acheteurs à ce prix : ce que vous pouvez vendre jusqu'à lui */
  buyQuantity: string | null;
  /** Vendeurs à ce prix : ce que vous pouvez acheter jusqu'à lui */
  sellQuantity: string | null;
  /** Le total jusqu'à ce prix, rapporté au plus grand total du carnet (barre de profondeur) */
  depthShare: number;
  /** Rang depuis la fourchette, 0 pour le meilleur prix de son côté */
  rank: number;
}

/** Sur téléphone, l'échelle garde les cinq meilleurs prix de chaque côté. */
export const SHOWN_LEVELS = 5;

/** Les vendeurs du plus cher au moins cher, puis les acheteurs du plus cher au moins cher. */
export function ladderRows(book: OrderBookResponse): LadderRow[] {
  const deepest = Math.max(
    1,
    ...[...book.asks, ...book.bids].map((level) => Number(level.cumulative)),
  );
  const asks = book.asks
    .map((level, rank) => ({
      key: `vente-${level.price}`,
      price: level.price,
      buyQuantity: null,
      sellQuantity: level.quantity,
      depthShare: Number(level.cumulative) / deepest,
      rank,
    }))
    .reverse();
  const bids = book.bids.map((level, rank) => ({
    key: `achat-${level.price}`,
    price: level.price,
    buyQuantity: level.quantity,
    sellQuantity: null,
    depthShare: Number(level.cumulative) / deepest,
    rank,
  }));
  return [...asks, ...bids];
}

/** Le bid, l'ask et la fourchette du modèle tombent entre deux pas : deux décimales de plus. */
export function formatModelPrice(value: string, tickSize: string): string {
  return formatPlainNumber(value, decimalsOf(tickSize) + 2);
}

/** La fourchette rapportée au dernier prix : 0.0005 pour 5 points de base. */
export function spreadRatio(book: OrderBookResponse): number {
  return Number(book.spread) / Number(book.lastPrice);
}

export interface DepthPoint {
  price: number;
  cumulative: number;
}

/** Les deux courbes de profondeur, de la fourchette vers l'extérieur. */
export function depthCurves(book: OrderBookResponse): { bids: DepthPoint[]; asks: DepthPoint[] } {
  const toPoint = (level: { price: string; cumulative: string }) => ({
    price: Number(level.price),
    cumulative: Number(level.cumulative),
  });
  return { bids: book.bids.map(toPoint), asks: book.asks.map(toPoint) };
}

/**
 * Ce que dit le carnet, en une phrase : jusqu'où un achat de toute la profondeur montrée ferait
 * monter le prix. Sans profondeur (modèle sans impact), la fourchette seule.
 */
export function bookTakeaway(book: OrderBookResponse): string {
  const deepest = book.asks.at(-1);
  const spread = `fourchette de ${formatModelPrice(book.spread, book.tickSize)} ${book.currency} (${formatRate(spreadRatio(book), 2)} du prix)`;
  if (deepest === undefined) {
    return `${spread} ; le modèle n'a pas d'impact à montrer au-delà.`;
  }
  const move = Number(deepest.price) / Number(book.lastPrice) - 1;
  return `${spread} ; acheter ${formatPlainNumber(deepest.cumulative, 0)} titres ferait monter le prix jusqu'à ${formatPrice(deepest.price, book.tickSize)} ${book.currency}, ${formatRate(move, 2)} au-dessus du dernier cours.`;
}
