import { formatPercent } from "@/shared/i18n/format";
import type { AgentRunSummaryResponse } from "@/shared/lib/api/generated/ai-service";
import type {
  BacktestSummaryResponse,
  PairsBacktestSummaryResponse,
} from "@/shared/lib/api/generated/market-engine";
import type { StressRunSummaryResponse } from "@/shared/lib/api/generated/risk-lab";

/**
 * Le résultat d'une analyse en quelques mots, sous son titre dans la liste (audit de design) :
 * sujet, date, résultat. Chaque texte lit un chiffre déjà reçu dans le résumé, sans rien calculer.
 */
export function backtestResult(backtest: BacktestSummaryResponse): string | null {
  const [best] = [...backtest.strategies].sort(
    (left, right) => right.totalReturn - left.totalReturn,
  );
  if (best === undefined) {
    return null;
  }
  const prefix = backtest.strategies.length > 1 ? "Meilleure : " : "";
  return `${prefix}${best.name} ${formatPercent(best.totalReturn)}`;
}

export function pairsResult(pair: PairsBacktestSummaryResponse): string {
  return `Paires ${formatPercent(pair.pairsReturn)}, référence ${formatPercent(pair.referenceReturn)}`;
}

export function agentResult(run: AgentRunSummaryResponse): string | null {
  const [agent, reference] = run.comparison;
  if (agent === undefined) {
    return null;
  }
  const own = `Agent ${formatPercent(agent.totalReturn)}`;
  return reference === undefined
    ? own
    : `${own}, ${reference.label.toLowerCase()} ${formatPercent(reference.totalReturn)}`;
}

export function stressResult(run: StressRunSummaryResponse): string | null {
  const count = run.testedBanks.length;
  if (count === 0) {
    return null;
  }
  return `${String(count)} banque${count > 1 ? "s" : ""} testée${count > 1 ? "s" : ""}`;
}
