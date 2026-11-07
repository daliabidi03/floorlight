import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useSearchParams } from "react-router";

import {
  getListStrategyStudiesQueryKey,
  type TuningRequest,
  useGetPathsStudy,
  useGetTuningStudy,
  useStartPathsStudy,
  useStartTuningStudy,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

import { useFollowedJob } from "./useFollowedJob";

/** L'adresse garde l'étude : un rechargement la reprend, « Mes analyses » la rouvre. */
export const PATHS_STUDY_PARAM = "chemins";
export const TUNING_STUDY_PARAM = "reglage";
const PATHS_JOB_PARAM = "job-chemins";
const TUNING_JOB_PARAM = "job-reglage";

/**
 * Les deux tests de robustesse d'un backtest (EXT-14, EXT-15) : lancés par l'API, suivis en
 * direct, puis relus. Le résultat prend la place du job dans l'adresse.
 */
export function useRobustnessStudy() {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const pathsJobId = params.get(PATHS_JOB_PARAM);
  const tuningJobId = params.get(TUNING_JOB_PARAM);
  const jobId = pathsJobId ?? tuningJobId;
  const followed = useFollowedJob(jobId);
  const resultId = followed.job?.status === "SUCCEEDED" ? followed.job.resultId : null;
  const resultParam = pathsJobId !== null ? PATHS_STUDY_PARAM : TUNING_STUDY_PARAM;

  useEffect(() => {
    if (resultId === null) {
      return;
    }
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete(PATHS_JOB_PARAM);
        next.delete(TUNING_JOB_PARAM);
        next.set(resultParam, resultId);
        return next;
      },
      { replace: true },
    );
    void queryClient.invalidateQueries({ queryKey: getListStrategyStudiesQueryKey() });
  }, [resultId, resultParam, setParams, queryClient]);

  const follow = (param: string, startedJobId: string) => {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete(PATHS_STUDY_PARAM);
      next.delete(TUNING_STUDY_PARAM);
      next.set(param, startedJobId);
      return next;
    });
  };
  const startPaths = useStartPathsStudy({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          follow(PATHS_JOB_PARAM, response.data.jobId);
        }
      },
    },
  });
  const startTuning = useStartTuningStudy({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          follow(TUNING_JOB_PARAM, response.data.jobId);
        }
      },
    },
  });
  const failure = startPaths.error ?? startTuning.error;

  return {
    jobId,
    job: followed.job,
    cancel: followed.cancel,
    isCancelling: followed.isCancelling,
    jobError: followed.error,
    runPaths: (backtestId: string, strategyKey: string) => {
      startPaths.mutate({ data: { backtestId, strategyKey } });
    },
    runTuning: (request: TuningRequest) => {
      startTuning.mutate({ data: request });
    },
    isStarting: startPaths.isPending || startTuning.isPending,
    problem: failure === null ? null : toProblem(failure).detail,
  };
}

/** Un éventail de chemins enregistré, tel qu'il a été calculé. */
export function usePathsStudy(studyId: string | null) {
  const query = useGetPathsStudy(studyId ?? "", {
    query: { enabled: studyId !== null, staleTime: Infinity },
  });
  return {
    study: query.data?.status === 200 ? query.data.data : null,
    isLoading: studyId !== null && query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Une étude de réglage enregistrée, telle qu'elle a été calculée. */
export function useTuningStudy(studyId: string | null) {
  const query = useGetTuningStudy(studyId ?? "", {
    query: { enabled: studyId !== null, staleTime: Infinity },
  });
  return {
    study: query.data?.status === 200 ? query.data.data : null,
    isLoading: studyId !== null && query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
