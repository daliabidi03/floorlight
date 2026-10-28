import { useQueryClient } from "@tanstack/react-query";

import {
  getGetExecutionParametersQueryKey,
  useGetExecutionParameters,
  useUpdateExecutionParameters,
} from "@/shared/lib/api/generated/market-engine";

/** Coûts du modèle d'exécution par classe d'actif (TRD-02, ADM-06) et version du modèle. */
export function useExecutionParameters() {
  const query = useGetExecutionParameters();
  return {
    model: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Enregistre les coûts d'une classe d'actif, puis relit la liste (nouvelle version). */
export function useSaveExecutionParameters() {
  const queryClient = useQueryClient();
  return useUpdateExecutionParameters({
    mutation: {
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: getGetExecutionParametersQueryKey() }),
    },
  });
}
