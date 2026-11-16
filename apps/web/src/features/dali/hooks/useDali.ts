import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation } from "react-router";

import {
  type DaliAnswerResponse,
  type DaliProblemResponse,
  type DaliProgressResponse,
  type DaliReadingResponse,
  getAskDaliStreamUrl,
  getGetDaliConversationQueryOptions,
  getListDaliConversationsQueryKey,
} from "@/shared/lib/api/generated/core-api";
import { postEventStream, type StreamEvent } from "@/shared/lib/api/http-client";
import { toProblem } from "@/shared/lib/api/problem";

/** Un échange avec Dali : la question posée et sa réponse. */
export interface DaliExchange {
  id: number;
  question: string;
  reply: DaliAnswerResponse;
}

/** Les messages précédents envoyés avec le nouveau, pour comprendre « et le put ? » (EXT-103). */
export const MAX_HISTORY = 6;

/** La question en cours, et ce que Dali dit faire pendant qu'il répond (EXT-117). */
export interface DaliPending {
  question: string;
  /** Vide tant qu'il cherche ; puis les passages qu'il lit, titre et source. */
  readings: DaliReadingResponse[];
}

/**
 * La conversation avec Dali (EXT-84, EXT-103, EXT-116) : chaque question part au serveur avec la
 * page ouverte (« cette page », « ce graphique »), les questions précédentes et la conversation en
 * cours ; il répond avec nos contenus et leur source, et garde l'échange dans cette conversation.
 * La réponse arrive au fur et à mesure (EXT-117) : il dit qu'il cherche, puis ce qu'il lit, puis
 * rend la réponse vérifiée. Une conversation de l'historique se reprend là où elle s'était arrêtée.
 */
export function useDali() {
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [exchanges, setExchanges] = useState<DaliExchange[]>([]);
  const [isResuming, setIsResuming] = useState(false);
  const [resumeProblem, setResumeProblem] = useState<string | null>(null);
  const [pending, setPending] = useState<DaliPending | null>(null);
  const [askProblem, setAskProblem] = useState<string | null>(null);

  async function streamAnswer(question: string) {
    const history = exchanges
      .slice(-MAX_HISTORY)
      // La source de chaque réponse, par son identifiant : le serveur en retrouve le titre
      // pour comprendre « et le put ? », jamais un texte renvoyé par le navigateur (ADR-078)
      .map((exchange) => ({
        question: exchange.question,
        answerSource: exchange.reply.answer?.id ?? null,
      }));
    setAskProblem(null);
    setPending({ question, readings: [] });
    const onEvent = (event: StreamEvent) => {
      if (event.name === "progress") {
        const progress = event.data as DaliProgressResponse;
        setPending({ question, readings: progress.readings });
      } else if (event.name === "answer") {
        const reply = event.data as DaliAnswerResponse;
        setConversationId(reply.conversationId);
        setExchanges((current) => [...current, { id: current.length + 1, question, reply }]);
        void queryClient.invalidateQueries({ queryKey: getListDaliConversationsQueryKey() });
      } else if (event.name === "problem") {
        setAskProblem((event.data as DaliProblemResponse).detail);
      }
    };
    try {
      await postEventStream(
        getAskDaliStreamUrl(),
        { question, page: pathname, history, conversationId },
        onEvent,
      );
    } catch (error) {
      setAskProblem(toProblem(error).detail);
    } finally {
      setPending(null);
    }
  }

  return {
    conversationId,
    exchanges,
    ask: (question: string) => {
      void streamAnswer(question);
    },
    pending,
    /** Une nouvelle conversation : la précédente reste dans l'historique. */
    startNew: () => {
      setConversationId(null);
      setExchanges([]);
      setResumeProblem(null);
      setAskProblem(null);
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
        setAskProblem(null);
      } catch (error) {
        setResumeProblem(toProblem(error).detail);
      } finally {
        setIsResuming(false);
      }
    },
    isAsking: pending !== null,
    isResuming,
    problem: askProblem ?? resumeProblem,
  };
}
