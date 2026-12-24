import { useEffect } from "react";
import { useShallow } from "zustand/react/shallow";

import { useListQuotes } from "@/shared/lib/api/generated/core-api";
import { subscribeRealtime } from "@/shared/lib/realtime/realtime-client";

import { createQuoteBatcher } from "../api/quote-batch";
import { type LiveQuote, useQuoteStore } from "../api/quote-store";
import { parseQuoteMessage } from "../utils/quote-message";

/** Au plus 200 symboles par photo (limite de `GET /api/v1/quotes`) : une page d'écran, un portefeuille. */
const MAX_SNAPSHOT_SYMBOLS = 200;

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
 * `withSnapshot: false` quand l'écran tient déjà les valeurs d'une autre lecture : la photo ferait
 * une requête de plus pour les mêmes chiffres (budget de requêtes, ADR-094).
 */
export function useQuoteSubscriptions(
  symbols: string[],
  { withSnapshot = true }: { withSnapshot?: boolean } = {},
): { isLoading: boolean } {
  const subscriptionKey = [...symbols].sort().join(",");
  const applyQuotes = useQuoteStore((state) => state.applyQuotes);
  // La photo des seuls instruments suivis (plus de 1 000 au catalogue, ADR-016) ; ensuite, le
  // WebSocket les tient à jour : la photo n'est jamais relue
  const requested = subscriptionKey === "" ? [] : subscriptionKey.split(",");
  const snapshot = useListQuotes(
    { symbol: requested.slice(0, MAX_SNAPSHOT_SYMBOLS) },
    { query: { staleTime: Infinity, enabled: withSnapshot && requested.length > 0 } },
  );

  useEffect(() => {
    if (snapshot.data?.status === 200) {
      applyQuotes(snapshot.data.data);
    }
  }, [snapshot.data, applyQuotes]);

  useEffect(() => {
    // Les cotations d'un même tick arrivent ensemble : un seul rendu pour toutes (NFR-01)
    const batcher = createQuoteBatcher(applyQuotes);
    const unsubscribers = subscriptionKey
      .split(",")
      .filter((symbol) => symbol !== "")
      .map((symbol) =>
        subscribeRealtime(`/topic/quotes/${symbol}`, (body) => {
          const quote = parseQuoteMessage(body);
          if (quote !== null) {
            batcher.add(quote);
          }
        }),
      );
    return () => {
      unsubscribers.forEach((unsubscribe) => {
        unsubscribe();
      });
      batcher.cancel();
    };
  }, [subscriptionKey, applyQuotes]);

  // isLoading, pas isPending : sans instrument à suivre, la photo n'est pas demandée et rien n'attend
  return { isLoading: snapshot.isLoading };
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
