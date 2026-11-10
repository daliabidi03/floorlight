import { useQueryClient } from "@tanstack/react-query";

import {
  getListMyPriceAlertsQueryKey,
  type PriceAlertRequest,
  type PriceAlertResponse,
  useCreatePriceAlert,
  useDeletePriceAlert,
  useListMyPriceAlerts,
} from "@/shared/lib/api/generated/core-api";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";

interface PriceAlerts {
  alerts: PriceAlertResponse[] | null;
  isLoading: boolean;
  isError: boolean;
  retry: () => void;
  create: (request: PriceAlertRequest) => Promise<boolean>;
  isCreating: boolean;
  createProblem: ProblemDetails | null;
  remove: (alertId: string) => void;
}

/** Mes alertes de prix (EXT-53, ADR-052 D4) : créer, lire, retirer. */
export function usePriceAlerts(): PriceAlerts {
  const queryClient = useQueryClient();
  const query = useListMyPriceAlerts();
  const refresh = () => queryClient.invalidateQueries({ queryKey: getListMyPriceAlertsQueryKey() });
  const create = useCreatePriceAlert({ mutation: { onSuccess: refresh } });
  const remove = useDeletePriceAlert({ mutation: { onSuccess: refresh } });
  return {
    alerts: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    isError: query.isError,
    retry: () => void query.refetch(),
    create: async (request) => {
      try {
        await create.mutateAsync({ data: request });
        return true;
      } catch {
        // Le refus est lu dans l'état de la mutation et affiché sous le formulaire
        return false;
      }
    },
    isCreating: create.isPending,
    createProblem: create.isError ? toProblem(create.error) : null,
    remove: (alertId) => {
      remove.mutate({ alertId });
    },
  };
}
