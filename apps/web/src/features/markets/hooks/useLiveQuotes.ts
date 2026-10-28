import { useEffect } from "react";
import { useShallow } from "zustand/react/shallow";

import { useListQuotes } from "@/shared/lib/api/generated/core-api";
import { subscribeRealtime } from "@/shared/lib/realtime/realtime-client";

import { type LiveQuote, useQuoteStore } from "../api/quote-store";
import { parseQuoteMessage } from "../utils/quote-message";

/** Les cotations des seuls instruments demandés (`symbols` : liste triée, séparée par des virgules). */
function pickQuotes(quotes: Record<string, LiveQuote>, symbols: string): Record<string, LiveQuote> {
  const picked: Record<string, LiveQuote> = {};
  for (const symbol of symbols.split(",")) {
    const live = quotes[symbol];
    if (live !== undefined) {
      picked[symbol] = live;
    }
  }
  return picked;
}

/**
 * Abonnement aux cotations des instruments (UI-06) : la photo REST de core-api, puis chaque
 * mouvement poussé par WebSocket sur /topic/quotes/<SYMBOLE>, rangés dans le magasin des
 * cotations. Ne lit aucune cotation : le composant ne se redessine pas quand elles changent.
 */
export function useQuoteSubscriptions(symbols: string[]): { isLoading: boolean } {
  const subscriptionKey = [...symbols].sort().join(",");
  const applyQuote = useQuoteStore((state) => state.applyQuote);
  const snapshot = useListQuotes({ query: { staleTime: Infinity } });

  useEffect(() => {
    if (snapshot.data?.status === 200) {
      snapshot.data.data.forEach(applyQuote);
    }
  }, [snapshot.data, applyQuote]);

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

  return { isLoading: snapshot.isPending };
}

/**
 * Cotations en direct des instruments demandés (abonnement compris). Le composant ne se
 * redessine que si la cotation d'un de SES instruments change (comparaison une à une,
 * `useShallow`) : une fiche n'est pas redessinée pour les autres instruments (NFR-01).
 */
export function useLiveQuotes(symbols: string[]): {
  quotes: Record<string, LiveQuote>;
  isLoading: boolean;
} {
  const { isLoading } = useQuoteSubscriptions(symbols);
  const key = [...symbols].sort().join(",");
  const quotes = useQuoteStore(useShallow((state) => pickQuotes(state.quotes, key)));
  return { quotes, isLoading };
}

/** Dernière cotation d'un seul instrument, sans abonnement (déjà fait par un parent). */
export function useLiveQuote(symbol: string): LiveQuote | undefined {
  return useQuoteStore((state) => state.quotes[symbol]);
}

/** Instruments qui ont déjà une cotation : change rarement (une fois par instrument). */
export function useQuotedSymbols(symbols: string[]): string[] {
  return useQuoteStore(
    useShallow((state) => symbols.filter((symbol) => state.quotes[symbol] !== undefined)),
  );
}
