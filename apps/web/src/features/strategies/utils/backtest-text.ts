import { formatPercent } from "@/shared/i18n/format";
import type { StrategyResultResponse } from "@/shared/lib/api/generated/market-engine";

const BUY_AND_HOLD = "buy-and-hold";

/** Valeur de départ comprise : la courbe d'une stratégie, en nombres pour le graphique. */
export function curveOf(strategy: StrategyResultResponse): (number | null)[] {
  return strategy.equity.map((point) => Number(point.value));
}

/**
 * Une stratégie active a-t-elle fait mieux que l'achat-conservation ? `null` quand la question ne
 * se pose pas : pas de référence, ou elle seule.
 */
export function beatsBuyAndHold(strategies: StrategyResultResponse[]): boolean | null {
  const reference = strategies.find((strategy) => strategy.templateId === BUY_AND_HOLD);
  const active = strategies.filter((strategy) => strategy !== reference);
  if (reference === undefined || active.length === 0) {
    return null;
  }
  return active.some((strategy) => strategy.metrics.totalReturn > reference.metrics.totalReturn);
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
  const bestText = `${best.name} en tête : ${formatPercent(best.metrics.totalReturn)}`;
  if (reference === undefined) {
    return `${bestText}, frais compris.`;
  }
  if (reference === best) {
    return `${bestText}. Aucune stratégie active n'a fait mieux que l'achat-conservation, frais compris.`;
  }
  return `${bestText}, contre ${formatPercent(reference.metrics.totalReturn)} en achat-conservation, frais compris.`;
}
