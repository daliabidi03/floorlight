import { keepPreviousData } from "@tanstack/react-query";

import { getGetGameToolsQueryKey, useGetGameTools } from "@/shared/lib/api/generated/market-engine";

/**
 * Les outils du joueur sur un actif (EXT-39), relus à chaque séance jouée : ils ne lisent que les
 * séances déjà jouées, donc changent avec elles.
 */
export function useGameTools(gameRunId: string, asset: string, step: number) {
  const params = { asset };
  const query = useGetGameTools(gameRunId, params, {
    query: {
      queryKey: [...getGetGameToolsQueryKey(gameRunId, params), step],
      placeholderData: keepPreviousData,
    },
  });
  return {
    tools: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    isRefreshing: query.isFetching && !query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
