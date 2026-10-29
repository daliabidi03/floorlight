import { useMutation } from "@tanstack/react-query";
import { useCallback } from "react";

import { type RiskPreviewResponse, previewRisk } from "@/shared/lib/api/generated/core-api";
import {
  type DemoExecutionResponse,
  executeDemoOrder,
} from "@/shared/lib/api/generated/market-engine";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";

import { DEMO_PRICE } from "../utils/demo-order";

export interface DemoOrderOutcome {
  quantity: number;
  /** Le contrôle du risque de core-api, avant toute exécution. */
  risk: RiskPreviewResponse;
  /** L'exécution du moteur, absente si le contrôle du risque a bloqué l'ordre (feu rouge). */
  execution: DemoExecutionResponse | null;
}

/**
 * Le chemin d'un vrai ordre (ADR-015 D3, D4), dans l'ordre : contrôle du risque par core-api,
 * puis, s'il passe, exécution par le modèle unique du moteur et bilan du portefeuille de
 * démonstration, dont le capital vient du contrôle du risque. Un ordre bloqué n'est pas exécuté.
 */
async function placeDemoOrder(
  quantity: number,
  annualVolatility: number,
): Promise<DemoOrderOutcome> {
  const risk = (await previewRisk({ quantity, price: DEMO_PRICE, annualVolatility })).data;
  if (risk.light === "RED") {
    return { quantity, risk, execution: null };
  }
  const execution = (
    await executeDemoOrder({
      quantity: String(quantity),
      price: String(DEMO_PRICE),
      cash: risk.capital,
    })
  ).data;
  return { quantity, risk, execution };
}

/** L'ordre du chapitre « L'ordre » : passé à la demande du visiteur (et une fois à l'arrivée). */
export function useDemoOrder() {
  const mutation = useMutation({
    mutationFn: ({ quantity, annualVolatility }: { quantity: number; annualVolatility: number }) =>
      placeDemoOrder(quantity, annualVolatility),
  });
  const { mutate } = mutation;
  const place = useCallback(
    (quantity: number, annualVolatility: number) => {
      mutate({ quantity, annualVolatility });
    },
    [mutate],
  );
  const problem: ProblemDetails | null = mutation.error === null ? null : toProblem(mutation.error);
  return { outcome: mutation.data ?? null, isPlacing: mutation.isPending, problem, place };
}
