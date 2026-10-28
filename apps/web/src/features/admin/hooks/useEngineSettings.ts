import { useQueryClient } from "@tanstack/react-query";

import {
  getGetEngineSettingsQueryKey,
  getGetMarketStatusQueryKey,
  useGetEngineSettings,
  useUpdateEngineSettings,
} from "@/shared/lib/api/generated/market-engine";

/**
 * Réglages du moteur de marché (ADM-06) : lecture et changement du mode des données. Après un
 * changement, réglages et état du fil sont relus (le badge de mode suit aussi en direct).
 */
export function useEngineSettings() {
  const queryClient = useQueryClient();
  const query = useGetEngineSettings();
  const update = useUpdateEngineSettings({
    mutation: {
      onSuccess: () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: getGetEngineSettingsQueryKey() }),
          queryClient.invalidateQueries({ queryKey: getGetMarketStatusQueryKey() }),
        ]),
    },
  });
  return {
    settings: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
    update,
  };
}
