import { useGetStressBankGap, useGetStressExplanations } from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

/** Quels chocs et quels canaux pèsent, pour chaque banque du test (XAI-ST-02, XAI-ST-04). */
export function useStressExplanations(runId: string) {
  // Rien à lire sans test : jamais « /stress-tests//explanations » (400) pendant le chargement
  const query = useGetStressExplanations(runId, { query: { enabled: runId !== "" } });
  return {
    explanations: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Ce qui sépare deux banques sous le scénario du test (XAI-ST-03, 05, 06). */
export function useStressBankGap(runId: string, first: string, second: string) {
  const query = useGetStressBankGap(runId, { first, second });
  return {
    gap: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
