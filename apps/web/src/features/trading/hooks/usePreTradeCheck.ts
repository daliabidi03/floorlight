import { useEffect, useState } from "react";

import {
  type PreTradeCheckRequest,
  type PreTradeCheckResponse,
  useCheckPreTradeRisk,
} from "@/shared/lib/api/generated/core-api";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";

/** Attente après la dernière frappe, comme l'estimation du coût : pas un calcul par touche. */
const CHECK_DELAY_MS = 400;

interface CheckResult {
  request: string;
  check: PreTradeCheckResponse | null;
  problem: ProblemDetails | null;
}

/**
 * Feu de risque d'un ordre en cours de saisie (RSK-01), calculé par le serveur. Rangé avec la
 * requête qu'il concerne : un feu périmé n'est jamais montré.
 */
export function usePreTradeCheck(request: PreTradeCheckRequest | null) {
  const { mutate, isPending } = useCheckPreTradeRisk();
  const [result, setResult] = useState<CheckResult | null>(null);
  const text = request === null ? "" : JSON.stringify(request);

  useEffect(() => {
    if (text === "") {
      return undefined;
    }
    const timer = setTimeout(() => {
      mutate(
        { data: JSON.parse(text) as PreTradeCheckRequest },
        {
          onSuccess: (response) => {
            setResult({ request: text, check: response.data, problem: null });
          },
          onError: (error) => {
            setResult({ request: text, check: null, problem: toProblem(error) });
          },
        },
      );
    }, CHECK_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [text, mutate]);

  const current = result?.request === text ? result : null;
  return {
    check: current?.check ?? null,
    problem: current?.problem ?? null,
    isLoading: text !== "" && (isPending || current === null),
  };
}
