import {
  useGetSupervisoryComparison,
  useListInternationalBanks,
} from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

/** Des données publiées une fois l'an : relues à une mise en ligne, pas pendant une visite. */
const STALE_TIME_MS = 30 * 60_000;

/** Les banques du stress test européen, lues seulement quand on veut en ajouter (EXT-172). */
export function useInternationalBanks(isEnabled: boolean) {
  const query = useListInternationalBanks({
    query: { enabled: isEnabled, staleTime: STALE_TIME_MS },
  });
  return {
    banks: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Notre baisse de CET1 et celle de l'EBA, banque par banque (EXT-173). */
export function useSupervisoryComparison() {
  const query = useGetSupervisoryComparison({ query: { staleTime: STALE_TIME_MS } });
  return {
    comparison: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
