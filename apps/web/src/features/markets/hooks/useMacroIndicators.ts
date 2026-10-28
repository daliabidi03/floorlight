import { useGetMacroIndicators } from "@/shared/lib/api/generated/market-engine";

/** Les chiffres changent une fois par mois au plus : relus toutes les heures suffit. */
const MACRO_REFRESH_MS = 3_600_000;

/** Derniers chiffres macroéconomiques des zones des devises, et leurs sources (UI-06). */
export function useMacroIndicators() {
  const result = useGetMacroIndicators({ query: { refetchInterval: MACRO_REFRESH_MS } });
  const response = result.data?.status === 200 ? result.data.data : null;
  return {
    indicators: response?.indicators ?? [],
    sources: response?.sources ?? [],
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
