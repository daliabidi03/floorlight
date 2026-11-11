import type { ExecutionResponse } from "@/shared/lib/api/generated/core-api";

/** Ce qu'ont coûté les exécutions d'un ordre, en devise de cotation (F-TRD-04 à F-TRD-06). */
export interface CostTotals {
  quantity: number;
  notional: number;
  commission: number;
  spread: number;
  impact: number;
  total: number;
  /** Les coûts rapportés au montant échangé */
  share: number;
  /** Prix moyen d'exécution et dernier prix donné au modèle, pondérés par les quantités */
  averagePrice: number;
  referencePrice: number;
}

/** Les coûts cumulés des exécutions ; rien si aucune exécution. */
export function costTotals(executions: ExecutionResponse[]): CostTotals | null {
  if (executions.length === 0) {
    return null;
  }
  const sum = (pick: (execution: ExecutionResponse) => number) =>
    executions.reduce((total, execution) => total + pick(execution), 0);
  const quantity = sum((execution) => Number(execution.quantity));
  const notional = sum((execution) => Number(execution.notional));
  const commission = sum((execution) => Number(execution.commission));
  const spread = sum((execution) => Number(execution.spreadCost));
  const impact = sum((execution) => Number(execution.impactCost));
  const total = commission + spread + impact;
  return {
    quantity,
    notional,
    commission,
    spread,
    impact,
    total,
    share: notional === 0 ? 0 : total / notional,
    averagePrice: notional / quantity,
    referencePrice:
      sum((execution) => Number(execution.referencePrice) * Number(execution.quantity)) / quantity,
  };
}
