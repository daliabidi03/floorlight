import type { GameRoomLeaderboardResponse } from "@/shared/lib/api/generated/core-api";
import type {
  GameRoomResponse,
  GameRunResponse,
  GameToolsResponse,
  ScenarioRunResponse,
} from "@/shared/lib/api/generated/market-engine";

import type { FakeHandler } from "./fake-api";
import game from "./fixtures/game-room.json" with { type: "json" };
import { jsonResponse } from "./render";
import { fakeRunCandles } from "./fake-scenarios";

/**
 * Une vraie partie du premier niveau de la Salle des jeux (market-engine du 08/11/2026, base de
 * test) : la salle d'un nouveau joueur, le niveau fermé refusé, la partie au départ, après dix
 * séances, puis réussie, et la salle après la réussite.
 */
export const FAKE_ROOM = game.room as GameRoomResponse;
export const FAKE_ROOM_AFTER_PASS = game.roomAfterPass as GameRoomResponse;
export const FAKE_LOCKED_PROBLEM = game.locked;
export const FAKE_GAME_STARTED = game.started as GameRunResponse;
export const FAKE_GAME_PLAYING = game.playing as GameRunResponse;
export const FAKE_GAME_PASSED = game.passed as GameRunResponse;
export const FAKE_SCENARIO_STARTED = game.startedScenario as ScenarioRunResponse;
export const FAKE_SCENARIO_PLAYING = game.playingScenario as ScenarioRunResponse;
export const FAKE_SCENARIO_FINISHED = game.finishedScenario as ScenarioRunResponse;
export const FAKE_TOOLS_EARLY = game.toolsEarly as GameToolsResponse;
export const FAKE_TOOLS = game.tools as GameToolsResponse;

const GAME_RUN_PATH = `/api/v1/market/game-room/runs/${FAKE_GAME_STARTED.id}`;
const SCENARIO_RUN_PATH = `/api/v1/market/scenario-runs/${FAKE_GAME_STARTED.scenarioRunId}`;

/** Le classement de l'Arène : composé par core-api à partir des scores de market-engine. */
const MY_SCORE = FAKE_GAME_PASSED.score ?? 0;
export const FAKE_GAME_LEADERBOARD: GameRoomLeaderboardResponse = {
  asOf: "2026-11-08T09:30:00Z",
  playerCount: 3,
  top: [
    { rank: 1, displayName: "Sami K.", isMe: false, score: 1240, passedLevels: 4 },
    { rank: 2, displayName: "Marie T.", isMe: true, score: MY_SCORE, passedLevels: 1 },
    { rank: 2, displayName: "Yassine B.", isMe: false, score: MY_SCORE, passedLevels: 1 },
  ],
  me: { rank: 2, displayName: "Marie T.", isMe: true, score: MY_SCORE, passedLevels: 1 },
};

/** Une partie de niveau à un moment donné : la partie de niveau et sa partie de scénario. */
export function gameRunHandlers(
  run: GameRunResponse,
  scenario: ScenarioRunResponse,
  tools: GameToolsResponse = FAKE_TOOLS,
): Record<string, FakeHandler> {
  return {
    [`GET ${GAME_RUN_PATH}`]: () => jsonResponse(200, run),
    [`GET ${SCENARIO_RUN_PATH}`]: () => jsonResponse(200, scenario),
    [`GET ${SCENARIO_RUN_PATH}/candles`]: () => jsonResponse(200, fakeRunCandles(scenario)),
    [`GET ${GAME_RUN_PATH}/tools`]: () => jsonResponse(200, tools),
  };
}

/** La Salle des jeux d'un nouveau joueur : jouer le premier niveau mène à sa partie. */
export function gameRoomHandlers(room: GameRoomResponse = FAKE_ROOM): Record<string, FakeHandler> {
  return {
    "GET /api/v1/market/game-room": () => jsonResponse(200, room),
    // Le résumé du classement de la salle (EXT-239 § 5.1)
    "GET /api/v1/arena/game-room/leaderboard": () => jsonResponse(200, FAKE_GAME_LEADERBOARD),
    "POST /api/v1/market/game-room/levels/marche-tranquille/runs": () =>
      jsonResponse(201, FAKE_GAME_STARTED),
    "POST /api/v1/market/game-room/levels/etude-de-marche/runs": () =>
      jsonResponse(422, FAKE_LOCKED_PROBLEM),
    ...gameRunHandlers(FAKE_GAME_STARTED, FAKE_SCENARIO_STARTED, FAKE_TOOLS_EARLY),
  };
}
