import {
  useGetOrderAnalysis,
  useListOrderExecutions,
  useListRiskSnapshots,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/**
 * Tout ce qu'il faut pour comprendre un ordre (EXT-76), lu à l'ouverture de sa fenêtre : l'analyse
 * (raison, résultat, position), ses exécutions (prix, coûts) et le risque mesuré à chacune.
 */
export function useOrderAnalysis(orderId: string, portfolioId: string, isEnabled: boolean) {
  const analysis = useGetOrderAnalysis(orderId, { query: { enabled: isEnabled } });
  const executions = useListOrderExecutions(orderId, { query: { enabled: isEnabled } });
  const risk = useListRiskSnapshots(portfolioId, { query: { enabled: isEnabled } });
  const error = analysis.error ?? executions.error;
  return {
    analysis: analysis.data?.status === 200 ? analysis.data.data : null,
    executions: executions.data?.status === 200 ? executions.data.data : null,
    snapshots: risk.data?.status === 200 ? risk.data.data.snapshots : [],
    isLoading: isEnabled && (analysis.isPending || executions.isPending),
    problem: error === null ? null : toProblem(error),
    retry: () => {
      void analysis.refetch();
      void executions.refetch();
    },
  };
}
