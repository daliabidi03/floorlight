import { useQueryClient } from "@tanstack/react-query";

import {
  getGetMyWatchlistQueryKey,
  type getMyWatchlistResponse,
  useGetMyWatchlist,
  useUnwatchInstrument,
  useWatchInstrument,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/**
 * Ma liste de suivi (EXT-42) : lue au tableau de bord, changée depuis la fiche d'un instrument ou
 * depuis le widget. Chaque changement renvoie la liste à jour, rangée tout de suite dans le cache.
 */
export function useWatchlist() {
  const queryClient = useQueryClient();
  const query = useGetMyWatchlist();
  // Toujours 200 : les refus arrivent en erreur (`changeProblem`)
  const remember = (response: getMyWatchlistResponse) => {
    queryClient.setQueryData(getGetMyWatchlistQueryKey(), response);
  };
  const watch = useWatchInstrument({ mutation: { onSuccess: remember } });
  const unwatch = useUnwatchInstrument({ mutation: { onSuccess: remember } });
  const watchlist = query.data?.status === 200 ? query.data.data : null;
  const changeError = watch.error ?? unwatch.error;
  return {
    watchlist,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
    isWatched: (symbol: string) => watchlist?.items.some((item) => item.symbol === symbol) ?? false,
    watch: (symbol: string) => {
      watch.mutate({ symbol });
    },
    unwatch: (symbol: string) => {
      unwatch.mutate({ symbol });
    },
    isChanging: watch.isPending || unwatch.isPending,
    changeProblem: changeError === null ? null : toProblem(changeError).detail,
  };
}
