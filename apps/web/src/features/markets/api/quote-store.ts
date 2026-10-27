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
  /** Garde une cotation si elle est plus récente que celle connue. */
  applyQuote: (quote: QuoteResponse) => void;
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

/** Dernière cotation reçue de chaque instrument (photo REST, puis WebSocket). */
export const useQuoteStore = create<QuoteState>()((set) => ({
  quotes: {},
  applyQuote: (quote) => {
    set((state) => {
      const known = state.quotes[quote.symbol]?.quote;
      if (known !== undefined && !isNewer(quote, known)) {
        return state;
      }
      return {
        quotes: { ...state.quotes, [quote.symbol]: { quote, move: moveBetween(known, quote) } },
      };
    });
  },
}));
