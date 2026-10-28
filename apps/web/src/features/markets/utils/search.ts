import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { normalizeForSearch } from "@/shared/lib/search-text";

/** Recherche simple dans le catalogue : symbole ou nom contenant le texte saisi. */
export function filterInstruments(
  instruments: InstrumentSummary[],
  query: string,
): InstrumentSummary[] {
  const needle = normalizeForSearch(query);
  if (needle === "") {
    return instruments;
  }
  return instruments.filter(
    (instrument) =>
      normalizeForSearch(instrument.symbol).includes(needle) ||
      normalizeForSearch(instrument.name).includes(needle),
  );
}
