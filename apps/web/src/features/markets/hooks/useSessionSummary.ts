import { useGetSessionSummary } from "@/shared/lib/api/generated/market-engine";

import { SESSION_STALE_TIME_MS } from "../utils/session-refresh";

/** Les places changent d'état au plus chaque minute : le résumé est relu au même rythme. */
const REFRESH_MS = 60_000;

/**
 * La séance en deux nombres (étape C), calculés par le moteur : places ouvertes, et instruments
 * que l'on peut négocier maintenant (leur place est en séance, indices exclus).
 */
export function useSessionSummary() {
  const query = useGetSessionSummary({
    query: { staleTime: SESSION_STALE_TIME_MS, refetchInterval: REFRESH_MS },
  });
  return {
    summary: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    hasError: query.isError,
  };
}
