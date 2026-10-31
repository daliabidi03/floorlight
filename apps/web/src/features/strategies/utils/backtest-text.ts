import { formatPercent } from "@/shared/i18n/format";
import type { StrategyResultResponse } from "@/shared/lib/api/generated/market-engine";

const BUY_AND_HOLD = "buy-and-hold";

/** Valeur de départ comprise : la courbe d'une stratégie, en nombres pour le graphique. */
export function curveOf(strategy: StrategyResultResponse): (number | null)[] {
  return strategy.equity.map((point) => Number(point.value));
}

/**
 * La phrase « À retenir » (docs/02 §6) : la stratégie en tête, comparée à la référence simple
 * (achat-conservation, CLAUDE.md §10), frais compris.
 */
export function comparisonTakeaway(strategies: StrategyResultResponse[]): string {
  const ranked = [...strategies].sort(
    (first, second) => second.metrics.totalReturn - first.metrics.totalReturn,
  );
  const best = ranked[0];
  if (best === undefined) {
    return "";
  }
  const reference = strategies.find((strategy) => strategy.templateId === BUY_AND_HOLD);
  const bestText = `${best.name} finit en tête : ${formatPercent(best.metrics.totalReturn)}`;
  if (reference === undefined) {
    return `${bestText}, frais compris.`;
  }
  if (reference === best) {
    return `${bestText}. Aucune stratégie active n'a fait mieux que l'achat-conservation, frais compris.`;
  }
  return `${bestText}, contre ${formatPercent(reference.metrics.totalReturn)} pour l'achat-conservation, frais compris.`;
}
