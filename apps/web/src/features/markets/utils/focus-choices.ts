import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";

/**
 * Les instruments que le graphique « Évolution du cours » propose (EXT-226) : ceux que je suis
 * d'abord, puis les indices (ceux du catalogue d'origine s'il y en a, sinon tous) ; chacun une fois.
 * Le premier est montré à l'ouverture : jamais un instrument choisi au hasard.
 */
export function focusChoicesOf(
  instruments: readonly InstrumentSummary[],
  watchedSymbols: readonly string[],
): InstrumentSummary[] {
  const bySymbol = new Map(instruments.map((instrument) => [instrument.symbol, instrument]));
  const watched = watchedSymbols
    .map((symbol) => bySymbol.get(symbol))
    .filter((instrument): instrument is InstrumentSummary => instrument !== undefined);
  const indices = instruments.filter((instrument) => instrument.assetClass === "INDEX");
  const featuredIndices = indices.filter((instrument) => instrument.isFeatured);
  const chosen = [...watched, ...(featuredIndices.length > 0 ? featuredIndices : indices)];
  return chosen.filter(
    (instrument, index) => chosen.findIndex((item) => item.symbol === instrument.symbol) === index,
  );
}
