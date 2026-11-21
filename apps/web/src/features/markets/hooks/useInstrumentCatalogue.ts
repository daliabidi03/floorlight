import { type QuoteProvider, useListInstruments } from "@/shared/lib/api/generated/market-engine";

/** Le catalogue change rarement : il est gardé 5 minutes avant d'être relu. */
const CATALOGUE_STALE_TIME_MS = 5 * 60_000;

/**
 * Tous les instruments actifs (OBJ-02), filtrés ensuite à l'écran sans nouvel appel. `isEnabled` :
 * faux tant que l'écran n'en a pas besoin (plus de 1 000 instruments, 380 Ko : Marchés ne le lit
 * qu'à l'ouverture d'un onglet ou d'un bloc qui s'en sert, EXT-226).
 */
export function useInstrumentCatalogue(isEnabled = true) {
  const result = useListInstruments(undefined, {
    query: { staleTime: CATALOGUE_STALE_TIME_MS, enabled: isEnabled },
  });
  return {
    instruments: result.data?.status === 200 ? result.data.data : [],
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}

/**
 * Le catalogue d'origine seul (environ 60 instruments), celui du bandeau des cotations : le bandeau,
 * présent sur chaque écran, ne lit plus le catalogue élargi entier (EXT-129, plus de 1 000).
 */
export function useFeaturedInstruments() {
  const result = useListInstruments(
    { featuredOnly: true },
    { query: { staleTime: CATALOGUE_STALE_TIME_MS } },
  );
  return {
    instruments: result.data?.status === 200 ? result.data.data : [],
    isLoading: result.isPending,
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
