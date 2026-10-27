import { useEffect } from "react";

import { useListQuotes } from "@/shared/lib/api/generated/core-api";
import { subscribeRealtime } from "@/shared/lib/realtime/realtime-client";

import { type LiveQuote, useQuoteStore } from "../api/quote-store";
import { parseQuoteMessage } from "../utils/quote-message";

/**
 * Cotations en direct (UI-06) : la dernière cotation de chaque instrument (photo REST de core-api),
 * puis chaque mouvement poussé par WebSocket sur /topic/quotes/<SYMBOLE>.
 */
export function useLiveQuotes(symbols: string[]): {
  quotes: Record<string, LiveQuote>;
  isLoading: boolean;
} {
  const applyQuote = useQuoteStore((state) => state.applyQuote);
  const quotes = useQuoteStore((state) => state.quotes);
  const snapshot = useListQuotes({ query: { staleTime: Infinity } });

  useEffect(() => {
    if (snapshot.data?.status === 200) {
      snapshot.data.data.forEach(applyQuote);
    }
  }, [snapshot.data, applyQuote]);

  const subscriptionKey = [...symbols].sort().join(",");
  useEffect(() => {
    const unsubscribers = subscriptionKey
      .split(",")
      .filter((symbol) => symbol !== "")
      .map((symbol) =>
        subscribeRealtime(`/topic/quotes/${symbol}`, (body) => {
          const quote = parseQuoteMessage(body);
          if (quote !== null) {
            applyQuote(quote);
          }
        }),
      );
    return () => {
      unsubscribers.forEach((unsubscribe) => {
        unsubscribe();
      });
    };
  }, [subscriptionKey, applyQuote]);

  return { quotes, isLoading: snapshot.isPending };
}
