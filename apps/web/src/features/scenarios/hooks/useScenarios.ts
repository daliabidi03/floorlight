import { useListScenarioRuns, useListScenarios } from "@/shared/lib/api/generated/market-engine";

/** Les scénarios jouables (FOR-05) et mes parties, de la plus récente à la plus ancienne. */
export function useScenarios() {
  const scenarios = useListScenarios({ query: { staleTime: Infinity } });
  const runs = useListScenarioRuns();
  return {
    scenarios: scenarios.data?.status === 200 ? scenarios.data.data : null,
    runs: runs.data?.status === 200 ? runs.data.data : null,
    error: scenarios.error,
    runsError: runs.error,
    retry: () => {
      void scenarios.refetch();
      void runs.refetch();
    },
  };
}
