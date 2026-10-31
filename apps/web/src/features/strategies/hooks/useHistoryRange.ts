import { useGetHistoryRange } from "@/shared/lib/api/generated/market-engine";

/** Les jours qu'un backtest de l'instrument peut couvrir (premier et dernier jour d'historique). */
export function useHistoryRange(symbol: string) {
  const query = useGetHistoryRange(symbol, { query: { enabled: symbol !== "" } });
  return {
    range: query.data?.status === 200 ? query.data.data : null,
    isLoading: symbol !== "" && query.isPending,
    error: query.error,
  };
}
