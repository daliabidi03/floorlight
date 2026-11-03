import type {
  PairReason,
  PairsBacktestResponse,
  PairTradeResponse,
} from "@/shared/lib/api/generated/market-engine";
import { formatNumber, formatPercent, formatRate } from "@/shared/i18n/format";

export const PAIR_REASON_LABELS: Record<PairReason, string> = {
  ENTRY: "Ouverture",
  EXIT: "Sortie : écart revenu",
  STOP: "Arrêt : écart emballé",
  HOLD: "Achat de la référence",
};

/** « Vente de 31 GC » ; une vente qui ouvre une position est une vente à découvert. */
export function pairTradeText(trade: PairTradeResponse): string {
  const quantity = formatNumber(Number(trade.quantity), 0);
  const isShortOpening = trade.side === "SELL" && trade.reason === "ENTRY";
  if (trade.side === "BUY") {
    return `Achat de ${quantity} ${trade.symbol}`;
  }
  return isShortOpening
    ? `Vente à découvert de ${quantity} ${trade.symbol}`
    : `Vente de ${quantity} ${trade.symbol}`;
}

/** « ±2,0 » : un seuil de l'écart réduit, dans les deux sens. */
export function thresholdText(value: number): string {
  return `±${formatNumber(value, 1)}`;
}

/** Phrase « À retenir » des courbes : la paire contre la référence, et leurs risques. */
export function pairsTakeaway(
  backtest: Pick<PairsBacktestResponse, "strategies" | "nameA" | "nameB">,
): string {
  const [pairs, reference] = backtest.strategies;
  if (pairs === undefined || reference === undefined) {
    return "";
  }
  const pairsReturn = formatPercent(pairs.metrics.totalReturn);
  const referenceReturn = formatPercent(reference.metrics.totalReturn);
  const pairsVolatility = pairs.metrics.annualizedVolatility;
  const referenceVolatility = reference.metrics.annualizedVolatility;
  const risks =
    pairsVolatility === null || referenceVolatility === null
      ? ""
      : `, avec une volatilité de ${formatRate(pairsVolatility, 1)} contre ${formatRate(referenceVolatility, 1)}`;
  const verdict =
    pairs.metrics.totalReturn > reference.metrics.totalReturn
      ? "Le trading de paires a fait mieux"
      : "Le trading de paires n'a pas fait mieux";
  return `${verdict} que l'achat-conservation de ${backtest.nameA} et de ${backtest.nameB} : ${pairsReturn} contre ${referenceReturn}, frais compris${risks}.`;
}
