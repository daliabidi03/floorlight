import { useQueryClient } from "@tanstack/react-query";

import {
  type ScenarioOrderRequest,
  type ScenarioRunResponse,
  getGetScenarioRunQueryKey,
  getListScenarioRunsQueryKey,
  useAdvanceScenarioRun,
  useCancelScenarioOrders,
  useGetScenarioRun,
  usePlaceScenarioOrder,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

/**
 * Une partie et ses coups : passer un ordre, annuler les ordres en attente, jouer une ou cinq
 * séances. Chaque coup renvoie la partie à jour, rangée tout de suite dans le cache : l'écran
 * suit sans relire.
 */
export function useScenarioRun(runId: string, isEnabled = true) {
  const queryClient = useQueryClient();
  // La Salle des jeux ne connaît la partie de scénario qu'après avoir lu sa partie de niveau
  const query = useGetScenarioRun(runId, { query: { enabled: isEnabled } });
  const remember = (run: ScenarioRunResponse, headers: Headers) => {
    queryClient.setQueryData(getGetScenarioRunQueryKey(runId), { status: 200, data: run, headers });
    if (run.status === "FINISHED") {
      void queryClient.invalidateQueries({ queryKey: getListScenarioRunsQueryKey() });
    }
  };
  const order = usePlaceScenarioOrder({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 200) {
          remember(response.data, response.headers);
        }
      },
    },
  });
  const cancel = useCancelScenarioOrders({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 200) {
          remember(response.data, response.headers);
        }
      },
    },
  });
  const advance = useAdvanceScenarioRun({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 200) {
          remember(response.data, response.headers);
        }
      },
    },
  });
  const moveError = order.error ?? cancel.error ?? advance.error;
  return {
    run: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
    placeOrder: (request: ScenarioOrderRequest) => {
      order.mutate({ runId, data: request });
    },
    cancelOrders: () => {
      cancel.mutate({ runId });
    },
    advance: (sessions: number) => {
      advance.mutate({ runId, data: { sessions } });
    },
    isMoving: order.isPending || cancel.isPending || advance.isPending,
    moveProblem: moveError === null ? null : toProblem(moveError).detail,
  };
}
