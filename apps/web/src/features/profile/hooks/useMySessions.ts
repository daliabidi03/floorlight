import { useQueryClient } from "@tanstack/react-query";

import {
  getListMySessionsQueryKey,
  useCloseMyOtherSessions,
  useCloseMySession,
  useListMySessions,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/**
 * Mes sessions ouvertes (EXT-102) : une par connexion, la plus récente d'abord ; celle de ce
 * navigateur est marquée. Fermer une autre session révoque ses jetons : l'autre appareil devra se
 * reconnecter. « Fermer les autres sessions » les ferme toutes sauf celle-ci, en une fois. Le
 * serveur refuse de fermer la session courante (la déconnexion sert à cela).
 */
export function useMySessions() {
  const queryClient = useQueryClient();
  const query = useListMySessions();
  const refresh = {
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListMySessionsQueryKey() }),
    },
  };
  const close = useCloseMySession(refresh);
  const closeOthers = useCloseMyOtherSessions(refresh);
  const failed = close.isError ? close.error : closeOthers.isError ? closeOthers.error : null;
  return {
    sessions: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
    close: (sessionId: string) => {
      close.mutate({ sessionId });
    },
    closingId: close.isPending ? close.variables.sessionId : null,
    closeOthers: () => {
      closeOthers.mutate();
    },
    isClosingOthers: closeOthers.isPending,
    closedOthers: closeOthers.data?.status === 200 ? closeOthers.data.data.closed : null,
    problem: failed === null ? null : toProblem(failed),
  };
}
