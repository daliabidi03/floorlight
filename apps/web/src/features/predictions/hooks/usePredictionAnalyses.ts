import {
  useGetTrendPredictionAnalysis,
  useListTrendPredictionAnalyses,
} from "@/shared/lib/api/generated/ai-service";

/** Mes prédictions gardées, de la plus récente à la plus ancienne (UI-09). */
export function usePredictionAnalyses(isAllowed: boolean) {
  const query = useListTrendPredictionAnalyses({ query: { enabled: isAllowed } });
  return {
    analyses: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Une prédiction gardée, rouverte telle qu'elle était affichée. */
export function usePredictionAnalysis(analysisId: string | null) {
  const query = useGetTrendPredictionAnalysis(analysisId ?? "", {
    query: { enabled: analysisId !== null },
  });
  return {
    analysis: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
