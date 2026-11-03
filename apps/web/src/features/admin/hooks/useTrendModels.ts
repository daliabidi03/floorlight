import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import {
  getListTrendModelsQueryKey,
  useActivateTrendModel,
  useListTrendModels,
  useStartTrendTraining,
} from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";
import { useToastStore } from "@/shared/ui/toast-store";

/** Les versions entraînées de tous les instruments (ADM-07), par instrument, la plus récente d'abord. */
export function useTrendModels() {
  const query = useListTrendModels();
  return {
    models: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Faire d'une version celle qui prédit pour son instrument (action auditée). */
export function useActivateModel(onDone: () => void) {
  const queryClient = useQueryClient();
  const notify = useToastStore((state) => state.notify);
  const mutation = useActivateTrendModel({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 200) {
          notify({
            tone: "success",
            title: "Version activée",
            description: `${response.data.symbol} : la version ${String(response.data.version)} prédit désormais.`,
          });
        }
        onDone();
        return queryClient.invalidateQueries({ queryKey: getListTrendModelsQueryKey() });
      },
      onError: (error) => {
        notify({
          tone: "error",
          title: "Version non activée",
          description: toProblem(error).detail,
        });
      },
    },
  });
  return {
    activate: (modelId: string) => {
      mutation.mutate({ modelId });
    },
    isActivating: mutation.isPending,
  };
}

/** Lancer l'entraînement d'une nouvelle version : un calcul long, suivi par son job. */
export function useStartTraining() {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const mutation = useStartTrendTraining({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          setJobId(response.data.jobId);
        }
      },
    },
  });
  const refreshModels = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: getListTrendModelsQueryKey() }),
    [queryClient],
  );
  return {
    start: (symbol: string) => {
      mutation.mutate({ data: { symbol } });
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error),
    jobId,
    refreshModels,
  };
}
