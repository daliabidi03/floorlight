import { useQueryClient } from "@tanstack/react-query";

import {
  getGetModelParametersQueryKey,
  useGetModelParameters,
  useUpdateCurveParameters,
  useUpdateInstrumentParameters,
} from "@/shared/lib/api/generated/market-engine";

/** Paramètres des modèles de prix (ADM-06) : instruments, courbes des taux, bornes. */
export function useModelParameters() {
  const query = useGetModelParameters();
  return {
    parameters: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

function useRefreshParameters() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: getGetModelParametersQueryKey() });
}

/** Enregistre les paramètres d'un instrument, puis relit la liste (nouvelle version). */
export function useSaveInstrumentParameters() {
  const refresh = useRefreshParameters();
  return useUpdateInstrumentParameters({ mutation: { onSuccess: refresh } });
}

/** Enregistre la dynamique d'une courbe des taux, puis relit la liste. */
export function useSaveCurveParameters() {
  const refresh = useRefreshParameters();
  return useUpdateCurveParameters({ mutation: { onSuccess: refresh } });
}
