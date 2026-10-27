import { useGetInstrument } from "@/shared/lib/api/generated/market-engine";

/** Fiche d'un instrument et état de sa place de cotation. */
export function useInstrumentSheet(symbol: string) {
  const result = useGetInstrument(symbol);
  return {
    instrument: result.data?.status === 200 ? result.data.data : null,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
