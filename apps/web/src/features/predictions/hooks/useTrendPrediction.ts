import { useGetTrendPrediction } from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";

/** Une prédiction se recalcule au plus toutes les 10 minutes côté service : inutile de relire avant. */
const PREDICTION_STALE_MS = 10 * 60_000;

/**
 * La tendance prévue d'un instrument (IA-PRD-01). Sans modèle entraîné pour lui, le service répond
 * sans prédiction : un état vide attendu, jamais une erreur (ni dans la console du navigateur).
 */
export function useTrendPrediction(symbol: string) {
  const query = useGetTrendPrediction(symbol, { query: { staleTime: PREDICTION_STALE_MS } });
  const forecast = query.data?.status === 200 ? query.data.data : null;
  return {
    prediction: forecast?.prediction ?? null,
    isLoading: query.isPending,
    hasNoModel: forecast !== null && forecast.prediction === null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
