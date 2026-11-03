import { useQueryClient } from "@tanstack/react-query";

import {
  getListTrendPredictionAnalysesQueryKey,
  useKeepTrendPrediction,
} from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";
import { useToastStore } from "@/shared/ui/toast-store";

/** Garder la prédiction affichée dans « Mes analyses » (UI-09). */
export function useKeepPrediction() {
  const queryClient = useQueryClient();
  const notify = useToastStore((state) => state.notify);
  const mutation = useKeepTrendPrediction({
    mutation: {
      onSuccess: () => {
        notify({
          tone: "success",
          title: "Prédiction gardée",
          description: "Retrouvez-la, telle qu'elle est affichée, dans « Mes analyses ».",
        });
        return queryClient.invalidateQueries({
          queryKey: getListTrendPredictionAnalysesQueryKey(),
        });
      },
      onError: (error) => {
        notify({
          tone: "error",
          title: "Prédiction non gardée",
          description: toProblem(error).detail,
        });
      },
    },
  });
  return {
    keep: (symbol: string) => {
      mutation.mutate({ data: { symbol } });
    },
    isKeeping: mutation.isPending,
  };
}
