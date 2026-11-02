import type {
  OptionStrategyEvaluationResponse,
  OptionStrategyRequest,
  OptionStrategyShapeResponse,
} from "@/shared/lib/api/generated/market-engine";

import { type FakeHandler, sentJson } from "./fake-api";
import optionLab from "./fixtures/option-lab.json" with { type: "json" };
import { jsonResponse } from "./render";

/**
 * Réponses réelles du laboratoire des options (moteur de marché du 02/11/2026, compte trader de
 * démonstration) : un call couvert et un straddle sur Coca-Cola à 3 mois, et le refus d'un
 * sous-jacent qui n'est pas une action.
 */
export const FAKE_OPTION_STRATEGIES = optionLab.strategies as OptionStrategyShapeResponse[];
export const FAKE_COVERED_CALL = optionLab.coveredCall as OptionStrategyEvaluationResponse;
export const FAKE_STRADDLE = optionLab.straddle as OptionStrategyEvaluationResponse;
const REFUSAL = optionLab.refused;

/** Chaque demande reçue, pour vérifier ce que l'écran envoie. */
export function optionLabHandlers(
  requests: OptionStrategyRequest[] = [],
): Record<string, FakeHandler> {
  return {
    "GET /api/v1/market/option-strategies": () => jsonResponse(200, FAKE_OPTION_STRATEGIES),
    "POST /api/v1/market/option-strategies/evaluate": (init) => {
      const request = sentJson(init) as OptionStrategyRequest;
      requests.push(request);
      if (request.symbol !== "KO") {
        return jsonResponse(422, REFUSAL);
      }
      return jsonResponse(200, request.strategy === "STRADDLE" ? FAKE_STRADDLE : FAKE_COVERED_CALL);
    },
  };
}
