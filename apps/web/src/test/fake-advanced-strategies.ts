import type {
  HedgeEvaluationResponse,
  HedgeRequest,
  PairsBacktestCreateRequest,
  PairsBacktestResponse,
  OptionStrategyEvaluationResponse,
  OptionStrategyRequest,
  OptionStrategyShapeResponse,
} from "@/shared/lib/api/generated/market-engine";

import { type FakeHandler, sentJson } from "./fake-api";
import hedgeLab from "./fixtures/hedge-lab.json" with { type: "json" };
import optionLab from "./fixtures/option-lab.json" with { type: "json" };
import pairsBacktest from "./fixtures/pairs-backtest.json" with { type: "json" };
import { fakeJob } from "./fake-strategies";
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

/**
 * Réponses réelles du laboratoire de la couverture (moteur de marché du 03/11/2026) : pétrole WTI
 * couvert par du Brent (historiques réels), Coca-Cola par PepsiCo (historique synthétique), et le
 * refus de deux devises différentes.
 */
export const FAKE_OIL_HEDGE = hedgeLab.hedge as HedgeEvaluationResponse;
export const FAKE_SYNTHETIC_HEDGE = hedgeLab.synthetic as HedgeEvaluationResponse;
const HEDGE_REFUSAL = hedgeLab.refused;

export function hedgeLabHandlers(requests: HedgeRequest[] = []): Record<string, FakeHandler> {
  return {
    "POST /api/v1/market/hedges/evaluate": (init) => {
      const request = sentJson(init) as HedgeRequest;
      requests.push(request);
      if (request.hedgeSymbol === "AIR") {
        return jsonResponse(422, HEDGE_REFUSAL);
      }
      return jsonResponse(
        200,
        request.exposureSymbol === "KO" ? FAKE_SYNTHETIC_HEDGE : FAKE_OIL_HEDGE,
      );
    },
  };
}

/**
 * Un vrai backtest de paires (moteur de marché du 03/11/2026, compte trader de démonstration) :
 * l'or contre l'argent sur deux ans, historiques réels. Le lien s'est rompu : une entrée, un arrêt.
 */
export const FAKE_PAIRS_BACKTEST = pairsBacktest.backtest as PairsBacktestResponse;
export const FAKE_PAIRS_SUMMARY = pairsBacktest.summary;
export const PAIRS_JOB_ID = "j0000000-0000-0000-0000-000000000009";

/** Lancement accepté, job fini, résultat relu : le parcours d'un calcul long, d'un coup. */
export function pairsBacktestHandlers(
  requests: PairsBacktestCreateRequest[] = [],
): Record<string, FakeHandler> {
  return {
    "POST /api/v1/market/pairs-backtests": (init) => {
      requests.push(sentJson(init) as PairsBacktestCreateRequest);
      return jsonResponse(202, fakeJob({ jobId: PAIRS_JOB_ID, kind: "pairs_backtest" }));
    },
    [`GET /api/v1/market/jobs/${PAIRS_JOB_ID}`]: () =>
      jsonResponse(
        200,
        fakeJob({
          jobId: PAIRS_JOB_ID,
          kind: "pairs_backtest",
          status: "SUCCEEDED",
          progress: 100,
          message: "Terminé",
          resultId: FAKE_PAIRS_BACKTEST.id,
        }),
      ),
    [`GET /api/v1/market/pairs-backtests/${FAKE_PAIRS_BACKTEST.id}`]: () =>
      jsonResponse(200, FAKE_PAIRS_BACKTEST),
    "GET /api/v1/market/pairs-backtests": () => jsonResponse(200, [FAKE_PAIRS_SUMMARY]),
  };
}
