import { useQueryClient } from "@tanstack/react-query";

import {
  getGetModelParametersQueryKey,
  getListInstrumentsQueryKey,
  getListManagedInstrumentsQueryKey,
  useChangeInstrumentStatus,
  useCreateInstrument,
  useListManagedInstruments,
  useUpdateInstrument,
} from "@/shared/lib/api/generated/market-engine";

/** Instruments (ADM-02), archivés compris, et les places de chaque classe d'actifs. */
export function useManagedInstruments() {
  const query = useListManagedInstruments();
  return {
    data: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/**
 * Après une action, la liste est relue, ainsi que le catalogue (écran Marchés, bandeau,
 * recherche) et les paramètres des modèles : un instrument ajouté ou archivé y change aussi.
 */
function useRefreshInstruments() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: getListManagedInstrumentsQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getListInstrumentsQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetModelParametersQueryKey() }),
    ]);
}

export function useAddInstrument() {
  const refresh = useRefreshInstruments();
  return useCreateInstrument({ mutation: { onSuccess: refresh } });
}

export function useEditInstrument() {
  const refresh = useRefreshInstruments();
  return useUpdateInstrument({ mutation: { onSuccess: refresh } });
}

export function useChangeInstrumentActivity() {
  const refresh = useRefreshInstruments();
  return useChangeInstrumentStatus({ mutation: { onSuccess: refresh } });
}
