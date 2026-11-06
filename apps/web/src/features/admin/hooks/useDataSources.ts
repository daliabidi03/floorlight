import { useQueryClient } from "@tanstack/react-query";

import {
  type DataFeed,
  getListDataRefreshesQueryKey,
  getListDataSourcesQueryKey,
  useListDataRefreshes,
  useListDataSources,
  useRequestDataRefresh,
  useUpdateDataSource,
} from "@/shared/lib/api/generated/market-engine";

/** Une relance attendue est relue souvent : la collecte part dans la minute. */
const PENDING_REFRESH_MS = 5_000;

/** Sources de données citées sous les chiffres (ADM-02, règle d'or 6). */
export function useDataSources() {
  const query = useListDataSources();
  return {
    sources: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

export function useEditDataSource() {
  const queryClient = useQueryClient();
  return useUpdateDataSource({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListDataSourcesQueryKey() }),
    },
  });
}

/** Les mises à jour que l'on peut relancer, et où elles en sont (ADR-035). */
export function useDataRefreshes() {
  const queryClient = useQueryClient();
  const query = useListDataRefreshes({
    query: {
      refetchInterval: (state) => {
        const refreshes = state.state.data?.status === 200 ? state.state.data.data : [];
        const isPending = refreshes.some(
          (refresh) => refresh.requestedAt !== null && refresh.handledAt === null,
        );
        return isPending ? PENDING_REFRESH_MS : false;
      },
    },
  });
  const request = useRequestDataRefresh({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListDataRefreshesQueryKey() }),
    },
  });
  return {
    refreshes: query.data?.status === 200 ? query.data.data : [],
    request: (feed: DataFeed) => request.mutateAsync({ feed }),
    isRequesting: request.isPending,
  };
}
