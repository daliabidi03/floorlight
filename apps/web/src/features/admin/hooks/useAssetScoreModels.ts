import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import {
  getListAssetScoreModelsQueryKey,
  useActivateAssetScoreModel,
  useListAssetScoreModels,
  useStartAssetScoreTraining,
} from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";
import { useToastStore } from "@/shared/ui/toast-store";

/** Les versions du modèle commun du score des actifs (ADM-07), la plus récente d'abord. */
export function useAssetScoreModels() {
  const query = useListAssetScoreModels();
  return {
    models: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Faire d'une version celle qui note les instruments (action auditée). */
export function useActivateAssetScoreVersion(onDone: () => void) {
  const queryClient = useQueryClient();
  const notify = useToastStore((state) => state.notify);
  const mutation = useActivateAssetScoreModel({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 200) {
          notify({
            tone: "success",
            title: "Version activée",
            description: `La version ${String(response.data.version)} note désormais les instruments.`,
          });
        }
        onDone();
        return queryClient.invalidateQueries({ queryKey: getListAssetScoreModelsQueryKey() });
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
export function useStartAssetScoreVersion() {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const mutation = useStartAssetScoreTraining({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          setJobId(response.data.jobId);
        }
      },
    },
  });
  const refreshModels = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: getListAssetScoreModelsQueryKey() }),
    [queryClient],
  );
  return {
    start: () => {
      mutation.mutate();
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error),
    jobId,
    refreshModels,
  };
}
