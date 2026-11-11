import { useState } from "react";

import { type DaliAnswerResponse, useAskDali } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/** Un échange avec Dali : la question posée et sa réponse. */
export interface DaliExchange {
  id: number;
  question: string;
  reply: DaliAnswerResponse;
}

/**
 * La conversation avec Dali (EXT-84) : chaque question part au serveur, qui répond avec nos
 * contenus et leur source. La conversation vit le temps de la session de l'écran.
 */
export function useDali() {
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
      mutation.mutate({ data: { question } });
    },
    isAsking: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error).detail,
  };
}
