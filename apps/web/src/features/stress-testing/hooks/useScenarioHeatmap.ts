import { useGetScenarioHeatmap } from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

/** Chaque scénario, chaque indicateur, pour une banque (ST-RES-05, ST-MDL-06). */
export function useScenarioHeatmap(bankCode: string) {
  const query = useGetScenarioHeatmap(bankCode, { query: { enabled: bankCode !== "" } });
  return {
    rows: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
