import { type QuoteProvider, useListInstruments } from "@/shared/lib/api/generated/market-engine";

/** Le catalogue change rarement : il est gardé 5 minutes avant d'être relu. */
const CATALOGUE_STALE_TIME_MS = 5 * 60_000;

/** Tous les instruments actifs (OBJ-02), filtrés ensuite à l'écran sans nouvel appel. */
export function useInstrumentCatalogue() {
  const result = useListInstruments(undefined, { query: { staleTime: CATALOGUE_STALE_TIME_MS } });
  return {
    instruments: result.data?.status === 200 ? result.data.data : [],
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}

/** Le fournisseur de chaque instrument : il dit la catégorie de son cours (règle d'or 19). */
export function useQuoteProviders(): Record<string, QuoteProvider | null> {
  const { instruments } = useInstrumentCatalogue();
  return Object.fromEntries(
    instruments.map((instrument) => [instrument.symbol, instrument.quoteProvider]),
  );
}

/** Pas de cotation de chaque instrument, pour écrire ses prix avec leurs décimales (« 191,60 »). */
export function useTickSizes(): Record<string, string> {
  const { instruments } = useInstrumentCatalogue();
  return Object.fromEntries(
    instruments.map((instrument) => [instrument.symbol, instrument.tickSize]),
  );
}
