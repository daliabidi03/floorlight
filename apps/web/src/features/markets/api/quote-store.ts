import { create } from "zustand";

import type { QuoteResponse } from "@/shared/lib/api/generated/core-api";

/** Sens du dernier mouvement, pour le flash du prix (docs/02 §4, élément 8). */
export type PriceMove = "up" | "down" | "unchanged";

export interface LiveQuote {
  quote: QuoteResponse;
  move: PriceMove;
}

interface QuoteState {
  quotes: Record<string, LiveQuote>;
  /**
   * Garde chaque cotation plus récente que celle connue de son instrument ; toutes d'un coup, en
   * un seul rendu (NFR-01).
   */
  applyQuotes: (quotes: QuoteResponse[]) => void;
}

/**
 * Plus récente : générée plus tard, ou au même instant avec un numéro plus grand (même règle que
 * core-api). L'heure prime : après un redémarrage du fil, les numéros peuvent repartir de zéro.
 */
function isNewer(candidate: QuoteResponse, known: QuoteResponse): boolean {
  const candidateTime = Date.parse(candidate.generatedAt);
  const knownTime = Date.parse(known.generatedAt);
  if (candidateTime !== knownTime) {
    return candidateTime > knownTime;
  }
  return candidate.sequence > known.sequence;
}

function moveBetween(previous: QuoteResponse | undefined, next: QuoteResponse): PriceMove {
  if (previous === undefined) {
    return "unchanged";
  }
  const difference = Number(next.price) - Number(previous.price);
  return difference > 0 ? "up" : difference < 0 ? "down" : "unchanged";
}

/**
 * Les cotations connues, mises à jour par celles reçues qui sont plus récentes : une seule copie
 * de la table par lot (et aucune si rien n'est plus récent), pas une par cotation.
 */
function withNewer(
  quotes: Record<string, LiveQuote>,
  received: QuoteResponse[],
): Record<string, LiveQuote> {
  let updated: Record<string, LiveQuote> | null = null;
  for (const quote of received) {
    const known = (updated ?? quotes)[quote.symbol]?.quote;
    if (known === undefined || isNewer(quote, known)) {
      updated ??= { ...quotes };
      updated[quote.symbol] = { quote, move: moveBetween(known, quote) };
    }
  }
  return updated ?? quotes;
}

/** Dernière cotation reçue de chaque instrument (photo REST, puis WebSocket). */
export const useQuoteStore = create<QuoteState>()((set) => ({
  quotes: {},
  applyQuotes: (received) => {
    set((state) => {
      const quotes = withNewer(state.quotes, received);
      return quotes === state.quotes ? state : { quotes };
    });
  },
}));
