import { useQueryClient } from "@tanstack/react-query";

import {
  getListDataSourcesQueryKey,
  useListDataSources,
  useUpdateDataSource,
} from "@/shared/lib/api/generated/market-engine";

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
