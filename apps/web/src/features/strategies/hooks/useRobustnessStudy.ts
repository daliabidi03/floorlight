import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useSearchParams } from "react-router";

import {
  getListStrategyStudiesQueryKey,
  type TuningRequest,
  useGetPathsStudy,
  useGetTuningStudy,
  useGetUncertaintyStudy,
  useStartPathsStudy,
  useStartTuningStudy,
  useStartUncertaintyStudy,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

import { useFollowedJob } from "./useFollowedJob";

/** L'adresse garde l'étude : un rechargement la reprend, « Mes analyses » la rouvre. */
export const PATHS_STUDY_PARAM = "chemins";
export const TUNING_STUDY_PARAM = "reglage";
export const UNCERTAINTY_STUDY_PARAM = "incertitude";
const PATHS_JOB_PARAM = "job-chemins";
const TUNING_JOB_PARAM = "job-reglage";
const UNCERTAINTY_JOB_PARAM = "job-incertitude";
/** Chaque calcul suivi, et l'adresse de son résultat. */
const RESULT_OF_JOB = {
  [PATHS_JOB_PARAM]: PATHS_STUDY_PARAM,
  [TUNING_JOB_PARAM]: TUNING_STUDY_PARAM,
  [UNCERTAINTY_JOB_PARAM]: UNCERTAINTY_STUDY_PARAM,
};
const JOB_PARAMS = Object.keys(RESULT_OF_JOB) as (keyof typeof RESULT_OF_JOB)[];

/**
 * Les trois tests de robustesse d'un backtest (EXT-14, EXT-15, EXT-35) : lancés par l'API, suivis
 * en direct, puis relus. Le résultat prend la place du job dans l'adresse.
 */
export function useRobustnessStudy() {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const jobParam = JOB_PARAMS.find((param) => params.get(param) !== null) ?? null;
  const jobId = jobParam === null ? null : params.get(jobParam);
  const followed = useFollowedJob(jobId);
  const resultId = followed.job?.status === "SUCCEEDED" ? followed.job.resultId : null;
  const resultParam = RESULT_OF_JOB[jobParam ?? PATHS_JOB_PARAM];

  useEffect(() => {
    if (resultId === null) {
      return;
    }
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        JOB_PARAMS.forEach((param) => {
          next.delete(param);
        });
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
      Object.values(RESULT_OF_JOB).forEach((result) => {
        next.delete(result);
      });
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
  const startUncertainty = useStartUncertaintyStudy({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          follow(UNCERTAINTY_JOB_PARAM, response.data.jobId);
        }
      },
    },
  });
  const failure = startPaths.error ?? startTuning.error ?? startUncertainty.error;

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
    runUncertainty: (backtestId: string, strategyKey: string) => {
      startUncertainty.mutate({ data: { backtestId, strategyKey } });
    },
    isStarting: startPaths.isPending || startTuning.isPending || startUncertainty.isPending,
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

/** Un test face à l'incertitude enregistré, tel qu'il a été calculé (EXT-35). */
export function useUncertaintyStudy(studyId: string | null) {
  const query = useGetUncertaintyStudy(studyId ?? "", {
    query: { enabled: studyId !== null, staleTime: Infinity },
  });
  return {
    study: query.data?.status === 200 ? query.data.data : null,
    isLoading: studyId !== null && query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
