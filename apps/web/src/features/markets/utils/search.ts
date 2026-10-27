import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";

/** Texte comparable : sans majuscules ni accents, sans espaces autour. */
function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Recherche simple dans le catalogue : symbole ou nom contenant le texte saisi. */
export function filterInstruments(
  instruments: InstrumentSummary[],
  query: string,
): InstrumentSummary[] {
  const needle = normalize(query);
  if (needle === "") {
    return instruments;
  }
  return instruments.filter(
    (instrument) =>
      normalize(instrument.symbol).includes(needle) || normalize(instrument.name).includes(needle),
  );
}
