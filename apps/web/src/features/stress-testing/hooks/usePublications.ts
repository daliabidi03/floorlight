import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import {
  getListPublishedStressTestsQueryKey,
  getListStressTestsQueryKey,
  useGetPublishedStressTest,
  useGetSupervisoryResults,
  useListPublishedStressTests,
  usePublishStressTest,
  useWithdrawStressTest,
} from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

import { labelledRun } from "../utils/bank-format";

/** Les résultats officiels de l'EBA et de la Réserve fédérale, banque par banque (EXT-136). */
export function useSupervisoryResults() {
  const query = useGetSupervisoryResults({ query: { staleTime: Infinity } });
  return {
    supervisory: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Les stress tests publiés par les analystes, en lecture seule (EXT-138). */
export function usePublishedStressTests() {
  const query = useListPublishedStressTests();
  return {
    publications: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Un stress test publié, tel qu'il a été calculé. */
export function usePublishedStressTest(runId: string | null) {
  const query = useGetPublishedStressTest(runId ?? "", { query: { enabled: runId !== null } });
  const data = query.data?.status === 200 ? query.data.data : null;
  const published = useMemo(
    () => (data === null ? null : { ...data, run: labelledRun(data.run) }),
    [data],
  );
  return {
    published,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Publier un de mes stress tests, ou retirer sa publication (audité côté risk-lab). */
export function usePublication() {
  const queryClient = useQueryClient();
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: getListStressTestsQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListPublishedStressTestsQueryKey() });
  };
  const publish = usePublishStressTest({ mutation: { onSuccess: refresh } });
  const withdraw = useWithdrawStressTest({ mutation: { onSuccess: refresh } });
  const error = publish.error ?? withdraw.error;
  return {
    publish: (runId: string, title: string, note: string) => {
      publish.mutate({ runId, data: { title, note } });
    },
    withdraw: (runId: string) => {
      withdraw.mutate({ runId });
    },
    isBusy: publish.isPending || withdraw.isPending,
    problem: error === null ? null : toProblem(error),
  };
}
