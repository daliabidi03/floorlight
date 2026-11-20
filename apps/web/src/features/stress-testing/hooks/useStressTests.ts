import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";

import {
  getListStressTestsQueryKey,
  useGetStressTest,
  useListStressScenarios,
  useListMyRiskLabJobs,
  useListStressTests,
  useStartStressTest,
  type Severity,
} from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

import { labelledRun } from "../utils/bank-format";
import { STRESS_TEST_KIND } from "../utils/launch-steps";

/** Les scénarios prédéfinis (ST-SCN-03 à 10). */
export function useStressScenarios() {
  const query = useListStressScenarios();
  return {
    scenarios: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Mes stress tests, du plus récent au plus ancien. */
export function useStressRuns(isEnabled = true) {
  const query = useListStressTests({ query: { enabled: isEnabled } });
  return {
    runs: query.data?.status === 200 ? query.data.data : null,
    isLoading: isEnabled && query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Un stress test, tel qu'il a été calculé. */
export function useStressRun(runId: string | null) {
  const query = useGetStressTest(runId ?? "", { query: { enabled: runId !== null } });
  const data = query.data?.status === 200 ? query.data.data : null;
  const run = useMemo(() => (data === null ? null : labelledRun(data)), [data]);
  return {
    run,
    isLoading: runId !== null && query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Lancer un stress test : un calcul long, suivi par son job. */
export function useStartStress() {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const mutation = useStartStressTest({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          setJobId(response.data.jobId);
        }
      },
    },
  });
  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: getListStressTestsQueryKey() }),
    [queryClient],
  );
  return {
    start: (bankCodes: string[], scenarioCodes: string[], severity: Severity = "MODERATE") => {
      mutation.mutate({ data: { bankCodes, scenarioCodes, severity } });
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error),
    jobId,
    refresh,
  };
}

const RUNNING = new Set(["QUEUED", "RUNNING"]);

/**
 * Le stress test encore en calcul, s'il y en a un : on peut quitter la page et revenir, la
 * préparation reprend où elle en est (EXT-175).
 */
export function useRunningStressJob(): string | null {
  const query = useListMyRiskLabJobs();
  const jobs = query.data?.status === 200 ? query.data.data : [];
  const running = jobs.find((job) => job.kind === STRESS_TEST_KIND && RUNNING.has(job.status));
  return running?.jobId ?? null;
}
