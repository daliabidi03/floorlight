import { useGetFundamentals } from "@/shared/lib/api/generated/market-engine";

/** Les ratios suivent le cours : relus chaque minute. */
const FUNDAMENTALS_REFRESH_MS = 60_000;

/** Fiche fondamentale d'un instrument (ANA-02) : comptes et ratios, ou macroéconomie d'une paire. */
export function useInstrumentFundamentals(symbol: string) {
  const result = useGetFundamentals(symbol, {
    query: { refetchInterval: FUNDAMENTALS_REFRESH_MS },
  });
  return {
    fundamentals: result.data?.status === 200 ? result.data.data : null,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
