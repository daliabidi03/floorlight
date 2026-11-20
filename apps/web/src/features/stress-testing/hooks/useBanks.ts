import {
  useGetBank,
  useListBanks,
  useListIslamicComparables,
  useListUntestedBanks,
} from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

/** Le panel de banques du stress testing (ST-BNK-01). */
export function useBanks(isEnabled = true) {
  const query = useListBanks({ query: { enabled: isEnabled } });
  return {
    banks: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Une banque : son bilan, ses hypothèses, ce qui est publié et où. */
export function useBank(code: string, isEnabled: boolean) {
  const query = useGetBank(code, { query: { enabled: isEnabled } });
  return {
    bank: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Les banques cotées que le simulateur ne stresse pas, chacune avec sa raison (EXT-171). */
export function useUntestedBanks(isEnabled = true) {
  const query = useListUntestedBanks({ query: { enabled: isEnabled } });
  return {
    banks: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Les banques islamiques comparables, Tunisie et Golfe, chaque chiffre avec sa page (EXT-185). */
export function useIslamicComparables() {
  const query = useListIslamicComparables({ query: { staleTime: 30 * 60_000 } });
  return {
    comparables: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
