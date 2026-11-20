import { useGetCrisis, useListCrises } from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

/** Les fiches changent avec une mise en ligne, pas pendant une visite. */
const SHEETS_STALE_TIME_MS = 30 * 60_000;

/** Les crises rejouées, de la plus ancienne à la plus récente (EXT-163). */
export function useCrises(isEnabled = true) {
  const query = useListCrises({ query: { enabled: isEnabled, staleTime: SHEETS_STALE_TIME_MS } });
  return {
    crises: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** La fiche d'une crise (EXT-164), lue seulement une fois ouverte. */
export function useCrisis(code: string, isEnabled: boolean) {
  const query = useGetCrisis(code, {
    query: { enabled: isEnabled, staleTime: SHEETS_STALE_TIME_MS },
  });
  return {
    crisis: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
