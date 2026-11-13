import { useQueryClient } from "@tanstack/react-query";

import {
  getListMySessionsQueryKey,
  useCloseMySession,
  useListMySessions,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/**
 * Mes sessions ouvertes (EXT-102) : une par connexion, la plus récente d'abord ; celle de ce
 * navigateur est marquée. Fermer une autre session révoque ses jetons : l'autre appareil devra se
 * reconnecter. Le serveur refuse de fermer la session courante (la déconnexion sert à cela).
 */
export function useMySessions() {
  const queryClient = useQueryClient();
  const query = useListMySessions();
  const close = useCloseMySession({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListMySessionsQueryKey() }),
    },
  });
  return {
    sessions: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
    close: (sessionId: string) => {
      close.mutate({ sessionId });
    },
    closingId: close.isPending ? close.variables.sessionId : null,
    problem: close.isError ? toProblem(close.error) : null,
  };
}
