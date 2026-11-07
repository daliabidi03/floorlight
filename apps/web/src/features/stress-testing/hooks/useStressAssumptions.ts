import { useListStressAssumptions } from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

/** Les hypothèses du stress test, chacune avec sa source (EXT-17). */
export function useStressAssumptions() {
  const query = useListStressAssumptions();
  return {
    assumptions: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
