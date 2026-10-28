import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import {
  getGetPortfolioAllocationQueryKey,
  getGetPortfolioQueryKey,
  getListPortfolioPositionsQueryKey,
} from "@/shared/lib/api/generated/core-api";
import { subscribeRealtime } from "@/shared/lib/realtime/realtime-client";

/** Au plus une relecture toutes les 2 secondes, quel que soit le nombre de prix reçus. */
export const VALUATION_REFRESH_MS = 2_000;

/**
 * Valeur du portefeuille en temps réel (UI-03) : à chaque prix reçu pour un instrument détenu,
 * le portefeuille, ses positions et sa répartition sont relus. Le serveur fait tous les calculs
 * (cours × taux) : l'écran n'affiche que ce que l'API renvoie.
 */
export function useLiveValuation(portfolioId: string, heldSymbols: string[]): void {
  const queryClient = useQueryClient();
  const isScheduled = useRef(false);
  const symbolsKey = [...heldSymbols].sort().join(",");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refreshSoon = () => {
      if (isScheduled.current) {
        return;
      }
      isScheduled.current = true;
      timer = setTimeout(() => {
        isScheduled.current = false;
        void Promise.all([
          queryClient.invalidateQueries({ queryKey: getGetPortfolioQueryKey(portfolioId) }),
          queryClient.invalidateQueries({
            queryKey: getListPortfolioPositionsQueryKey(portfolioId),
          }),
          queryClient.invalidateQueries({
            queryKey: getGetPortfolioAllocationQueryKey(portfolioId),
          }),
        ]);
      }, VALUATION_REFRESH_MS);
    };
    const unsubscribers = symbolsKey
      .split(",")
      .filter((symbol) => symbol !== "")
      .map((symbol) => subscribeRealtime(`/topic/quotes/${symbol}`, refreshSoon));
    return () => {
      unsubscribers.forEach((unsubscribe) => {
        unsubscribe();
      });
      if (timer !== null) {
        clearTimeout(timer);
      }
      isScheduled.current = false;
    };
  }, [portfolioId, symbolsKey, queryClient]);
}
