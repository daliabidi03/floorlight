import { type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getListAgentRunsQueryKey,
  getListAssetAnalysesQueryKey,
  getListMyAiJobsQueryKey,
  getListMyPortfolioRecommendationsQueryKey,
  getListTrendPredictionAnalysesQueryKey,
  getMyAiAnalyses,
  type MyAiAnalysesResponse,
} from "@/shared/lib/api/generated/ai-service";
import {
  getListBacktestsQueryKey,
  getListMyMarketJobsQueryKey,
  getListPairsBacktestsQueryKey,
  getListStrategyStudiesQueryKey,
  getMyMarketAnalyses,
  type MyMarketAnalysesResponse,
} from "@/shared/lib/api/generated/market-engine";

const GROUPED_READS_KEY = ["/api/v1/my-analyses", "lectures groupées"] as const;

/** Les réponses rangées n'ont pas d'en-têtes à elles : la lecture groupée les a portés. */
function seed(queryClient: QueryClient, queryKey: readonly unknown[], data: unknown): void {
  // Une partie sans la permission vaut null : elle n'est pas lue, donc pas rangée
  if (data !== null) {
    queryClient.setQueryData(queryKey, { data, status: 200, headers: new Headers() });
  }
}

function seedMarket(queryClient: QueryClient, analyses: MyMarketAnalysesResponse): void {
  seed(queryClient, getListBacktestsQueryKey(), analyses.backtests);
  seed(queryClient, getListStrategyStudiesQueryKey(), analyses.strategyStudies);
  seed(queryClient, getListPairsBacktestsQueryKey(), analyses.pairsBacktests);
  seed(queryClient, getListMyMarketJobsQueryKey(), analyses.jobs);
}

function seedAi(queryClient: QueryClient, analyses: MyAiAnalysesResponse): void {
  seed(queryClient, getListTrendPredictionAnalysesQueryKey(), analyses.predictionAnalyses);
  seed(queryClient, getListAgentRunsQueryKey(), analyses.agentRuns);
  seed(queryClient, getListMyPortfolioRecommendationsQueryKey(), analyses.recommendations);
  seed(queryClient, getListAssetAnalysesQueryKey(), analyses.assetAnalyses);
  seed(queryClient, getListMyAiJobsQueryKey(), analyses.jobs);
}

/** Les deux lectures en parallèle ; une partie en échec n'est pas rangée et se relit seule. */
async function readGrouped(
  queryClient: QueryClient,
  canUseAi: boolean,
  signal: AbortSignal,
): Promise<true> {
  const [market, ai] = await Promise.allSettled([
    getMyMarketAnalyses({ signal }),
    canUseAi ? getMyAiAnalyses({ signal }) : Promise.resolve(null),
  ]);
  if (market.status === "fulfilled" && market.value.status === 200) {
    seedMarket(queryClient, market.value.data);
  }
  if (ai.status === "fulfilled" && ai.value !== null && ai.value.status === 200) {
    seedAi(queryClient, ai.value.data);
  }
  return true;
}

/**
 * « Mes analyses » en deux requêtes au lieu de neuf (NFR-01, ADR-094) : le moteur de marché
 * (backtests, robustesse, paires, calculs) et le service IA (prédictions, agent, recommandations,
 * analyses d'actifs, calculs), chacun en une lecture. Chaque liste est rangée dans le cache de sa
 * lecture séparée. `isReady` : les lectures séparées peuvent partir, sans doubler les groupées.
 */
export function useGroupedAnalysesReads({ canUseAi }: { canUseAi: boolean }): {
  isReady: boolean;
} {
  const queryClient = useQueryClient();
  const grouped = useQuery({
    queryKey: [...GROUPED_READS_KEY, canUseAi],
    queryFn: ({ signal }) => readGrouped(queryClient, canUseAi, signal),
    retry: false,
    // En échec, chaque liste se lit seule : un nouvel abonné ne relance pas la lecture groupée
    retryOnMount: false,
  });
  return { isReady: !grouped.isFetching && (grouped.isSuccess || grouped.isError) };
}
