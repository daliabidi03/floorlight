import { useState } from "react";
import { useLocation } from "react-router";

import { type DaliAnswerResponse, useAskDali } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/** Un échange avec Dali : la question posée et sa réponse. */
export interface DaliExchange {
  id: number;
  question: string;
  reply: DaliAnswerResponse;
}

/** Les messages précédents envoyés avec le nouveau, pour comprendre « et le put ? » (EXT-103). */
export const MAX_HISTORY = 6;

/**
 * La conversation avec Dali (EXT-84, EXT-103) : chaque question part au serveur avec la page
 * ouverte (« cette page », « ce graphique ») et les questions précédentes ; il répond avec nos
 * contenus et leur source. La conversation vit le temps de la session de l'écran.
 */
export function useDali() {
  const { pathname } = useLocation();
  const [exchanges, setExchanges] = useState<DaliExchange[]>([]);
  const mutation = useAskDali({
    mutation: {
      onSuccess: (response, variables) => {
        setExchanges((current) => [
          ...current,
          { id: current.length + 1, question: variables.data.question, reply: response.data },
        ]);
      },
    },
  });
  return {
    exchanges,
    ask: (question: string) => {
      const history = exchanges
        .slice(-MAX_HISTORY)
        // La source de chaque réponse, par son identifiant : le serveur en retrouve le titre
        // pour comprendre « et le put ? », jamais un texte renvoyé par le navigateur (ADR-078)
        .map((exchange) => ({
          question: exchange.question,
          answerSource: exchange.reply.answer?.id ?? null,
        }));
      mutation.mutate({ data: { question, page: pathname, history } });
    },
    isAsking: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error).detail,
  };
}
