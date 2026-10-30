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

/** Résultats montrés par la recherche Ctrl+K : assez pour choisir, jamais tout le catalogue. */
export const SEARCH_RESULT_LIMIT = 20;

/** Rang d'un instrument pour un texte : plus petit = plus pertinent ; aucun rang = écarté. */
function rankOf(instrument: InstrumentSummary, needle: string): number | null {
  const symbol = normalizeForSearch(instrument.symbol);
  const name = normalizeForSearch(instrument.name);
  if (symbol === needle) {
    return 0;
  }
  if (symbol.startsWith(needle)) {
    return 1;
  }
  if (name.startsWith(needle) || name.split(/[\s\-/.&]+/).some((word) => word.startsWith(needle))) {
    return 2;
  }
  if (symbol.includes(needle)) {
    return 3;
  }
  return name.includes(needle) ? 4 : null;
}

/**
 * Recherche classée et limitée du catalogue (plus de 1 000 instruments, ADR-016) : symbole exact,
 * puis début du symbole, puis début d'un mot du nom, puis le reste ; à rang égal, le catalogue
 * d'origine d'abord, puis le nom le plus court. Sans texte : le catalogue d'origine.
 */
export function rankInstruments(
  instruments: InstrumentSummary[],
  query: string,
  limit: number = SEARCH_RESULT_LIMIT,
): InstrumentSummary[] {
  const needle = normalizeForSearch(query);
  if (needle === "") {
    return instruments.filter((instrument) => instrument.isFeatured).slice(0, limit);
  }
  return instruments
    .map((instrument) => ({ instrument, rank: rankOf(instrument, needle) }))
    .filter((item): item is { instrument: InstrumentSummary; rank: number } => item.rank !== null)
    .sort(
      (first, second) =>
        first.rank - second.rank ||
        Number(second.instrument.isFeatured) - Number(first.instrument.isFeatured) ||
        first.instrument.name.length - second.instrument.name.length ||
        first.instrument.symbol.localeCompare(second.instrument.symbol),
    )
    .slice(0, limit)
    .map((item) => item.instrument);
}
