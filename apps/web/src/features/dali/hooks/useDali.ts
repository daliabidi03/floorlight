import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation } from "react-router";

import {
  type DaliAnswerResponse,
  getGetDaliConversationQueryOptions,
  getListDaliConversationsQueryKey,
  useAskDali,
} from "@/shared/lib/api/generated/core-api";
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
 * La conversation avec Dali (EXT-84, EXT-103, EXT-116) : chaque question part au serveur avec la
 * page ouverte (« cette page », « ce graphique »), les questions précédentes et la conversation en
 * cours ; il répond avec nos contenus et leur source, et garde l'échange dans cette conversation.
 * Une conversation de l'historique se reprend là où elle s'était arrêtée.
 */
export function useDali() {
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [exchanges, setExchanges] = useState<DaliExchange[]>([]);
  const [isResuming, setIsResuming] = useState(false);
  const [resumeProblem, setResumeProblem] = useState<string | null>(null);
  const mutation = useAskDali({
    mutation: {
      onSuccess: (response, variables) => {
        setConversationId(response.data.conversationId);
        setExchanges((current) => [
          ...current,
          { id: current.length + 1, question: variables.data.question, reply: response.data },
        ]);
        void queryClient.invalidateQueries({ queryKey: getListDaliConversationsQueryKey() });
      },
    },
  });
  return {
    conversationId,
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
      mutation.mutate({ data: { question, page: pathname, history, conversationId } });
    },
    /** Une nouvelle conversation : la précédente reste dans l'historique. */
    startNew: () => {
      setConversationId(null);
      setExchanges([]);
      setResumeProblem(null);
      mutation.reset();
    },
    /** Reprend une conversation de l'historique, telle qu'elle a été répondue. */
    resume: async (id: string) => {
      setIsResuming(true);
      setResumeProblem(null);
      try {
        const response = await queryClient.query(getGetDaliConversationQueryOptions(id));
        setConversationId(id);
        setExchanges(
          response.data.exchanges.map((exchange) => ({
            id: exchange.position,
            question: exchange.question,
            reply: exchange.answer,
          })),
        );
        mutation.reset();
      } catch (error) {
        setResumeProblem(toProblem(error).detail);
      } finally {
        setIsResuming(false);
      }
    },
    isAsking: mutation.isPending,
    isResuming,
    problem: mutation.error === null ? resumeProblem : toProblem(mutation.error).detail,
  };
}
