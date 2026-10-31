import { useQueries } from "@tanstack/react-query";

import { getGetBacktestQueryOptions } from "@/shared/lib/api/generated/market-engine";

/**
 * Les backtests comparés, en entier (courbes et mesures) : un résultat enregistré ne change plus,
 * il est lu une fois et partagé avec l'écran Stratégies.
 */
export function useComparedBacktests(backtestIds: string[]) {
  const queries = useQueries({
    queries: backtestIds.map((backtestId) =>
      getGetBacktestQueryOptions(backtestId, { query: { staleTime: Infinity } }),
    ),
  });
  const backtests = queries.flatMap((query) =>
    query.data?.status === 200 ? [query.data.data] : [],
  );
  const failed = queries.filter((query) => query.isError);
  return {
    backtests: backtests.length === backtestIds.length ? backtests : null,
    hasError: failed.length > 0,
    retry: () => {
      for (const query of failed) {
        void query.refetch();
      }
    },
  };
}
