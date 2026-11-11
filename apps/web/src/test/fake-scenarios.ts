import type {
  RunCandlesResponse,
  ScenarioResponse,
  ScenarioRunResponse,
  ScenarioRunSummaryResponse,
} from "@/shared/lib/api/generated/market-engine";

import type { FakeHandler } from "./fake-api";
import scenarios from "./fixtures/scenarios.json" with { type: "json" };
import { jsonResponse } from "./render";

/**
 * Une vraie partie du krach (moteur de marché du 03/11/2026, compte trader de démonstration) : au
 * départ, avec un ordre de vente de 200 unités d'actions, après cinq séances, puis terminée
 * (objectif tenu : perte maximale de 9,97 % depuis le plus haut).
 */
export const FAKE_SCENARIOS = scenarios.scenarios as ScenarioResponse[];
export const FAKE_RUN_STARTED = scenarios.started as ScenarioRunResponse;
export const FAKE_RUN_ORDERED = scenarios.ordered as ScenarioRunResponse;
export const FAKE_RUN_PLAYED = scenarios.played as ScenarioRunResponse;
export const FAKE_RUN_FINISHED = scenarios.finished as ScenarioRunResponse;
export const FAKE_RUN_SUMMARIES = scenarios.runs as ScenarioRunSummaryResponse[];

/**
 * Les bougies d'une partie, comme market-engine les calcule pour un scénario généré : ouverture
 * sur la clôture précédente, clôture de la séance ; plus haut et plus bas pris entre les deux.
 */
export function fakeRunCandles(run: ScenarioRunResponse): RunCandlesResponse {
  return {
    isReal: false,
    method: "Bougies calculées (pont brownien, F-SCN-05).",
    sessions: run.sessions
      .filter((item) => item.session > 0)
      .map((item) => {
        const previous = run.sessions.find((other) => other.session === item.session - 1);
        const candles = Object.fromEntries(
          Object.entries(item.closes).map(([code, close]) => {
            const open = previous?.closes[code] ?? close;
            const [low, high] = [open, close].sort(
              (first, second) => Number(first) - Number(second),
            );
            return [code, { open, high: high ?? close, low: low ?? open, close }];
          }),
        );
        return { session: item.session, day: null, candles };
      }),
  };
}

/** La partie suit les coups : départ, ordre, cinq séances. */
export function scenarioHandlers(): Record<string, FakeHandler> {
  const runPath = `/api/v1/market/scenario-runs/${FAKE_RUN_STARTED.id}`;
  let current: ScenarioRunResponse = FAKE_RUN_STARTED;
  return {
    "GET /api/v1/market/scenarios": () => jsonResponse(200, FAKE_SCENARIOS),
    "GET /api/v1/market/scenario-runs": () => jsonResponse(200, FAKE_RUN_SUMMARIES),
    "POST /api/v1/market/scenario-runs": () => jsonResponse(201, FAKE_RUN_STARTED),
    [`GET ${runPath}`]: () => jsonResponse(200, current),
    [`POST ${runPath}/orders`]: () => {
      current = FAKE_RUN_ORDERED;
      return jsonResponse(200, current);
    },
    [`DELETE ${runPath}/orders`]: () => {
      current = FAKE_RUN_STARTED;
      return jsonResponse(200, current);
    },
    [`GET ${runPath}/candles`]: () => jsonResponse(200, fakeRunCandles(current)),
    [`POST ${runPath}/advance`]: () => {
      current = FAKE_RUN_PLAYED;
      return jsonResponse(200, current);
    },
  };
}
