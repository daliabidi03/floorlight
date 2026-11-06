import { useQueryClient } from "@tanstack/react-query";

import {
  getListAiDatasetsQueryKey,
  useListAiDatasets,
  useSetAiDatasetUsage,
} from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";

/** Les données des modèles d'IA, mesurées à la lecture (ADM-04). */
export function useAiDatasets() {
  const query = useListAiDatasets();
  return {
    datasets: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Écarter un jeu des prochains entraînements, ou le reprendre : une action auditée. */
export function useDatasetUsage() {
  const queryClient = useQueryClient();
  return useSetAiDatasetUsage({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListAiDatasetsQueryKey() }),
    },
  });
}
