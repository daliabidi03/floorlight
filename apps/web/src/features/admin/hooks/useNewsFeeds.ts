import { useQueryClient } from "@tanstack/react-query";

import {
  getGetNewsQueryKey,
  getListNewsFeedsQueryKey,
  useChangeNewsFeedStatus,
  useCreateNewsFeed,
  useListNewsFeeds,
  useUpdateNewsFeed,
} from "@/shared/lib/api/generated/market-engine";

/** Flux d'actualités (ADM-02) : état de leur lecture, et sources RSS que l'on peut citer. */
export function useNewsFeeds() {
  const query = useListNewsFeeds();
  return {
    data: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/**
 * Après une action, la liste des flux est relue, et le fil d'actualités aussi : un flux archivé
 * n'y montre plus ses titres.
 */
function useRefreshFeeds() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: getListNewsFeedsQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetNewsQueryKey() }),
    ]);
}

export function useCreateFeed() {
  const refresh = useRefreshFeeds();
  return useCreateNewsFeed({ mutation: { onSuccess: refresh } });
}

export function useUpdateFeed() {
  const refresh = useRefreshFeeds();
  return useUpdateNewsFeed({ mutation: { onSuccess: refresh } });
}

export function useChangeFeedStatus() {
  const refresh = useRefreshFeeds();
  return useChangeNewsFeedStatus({ mutation: { onSuccess: refresh } });
}
