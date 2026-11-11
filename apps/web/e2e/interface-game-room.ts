import type { Page } from "@playwright/test";

import game from "../src/test/fixtures/game-room.json" with { type: "json" };

/** La partie de niveau de l'interface seule : une vraie partie du premier niveau. */
export const INTERFACE_GAME_RUN_ID = game.started.id;

/**
 * Classement de l'Arène de l'interface seule : composé comme core-api le compose (noms
 * d'affichage, rangs partagés), à partir du score réel de la partie exportée.
 */
const INTERFACE_LEADERBOARD = {
  asOf: "2026-11-08T09:30:00Z",
  playerCount: 3,
  top: [
    { rank: 1, displayName: "Sami K.", isMe: false, score: 1240, passedLevels: 4 },
    { rank: 2, displayName: "Admin (démo)", isMe: true, score: game.passed.score, passedLevels: 1 },
    { rank: 2, displayName: "Yassine B.", isMe: false, score: game.passed.score, passedLevels: 1 },
  ],
  me: {
    rank: 2,
    displayName: "Admin (démo)",
    isMe: true,
    score: game.passed.score,
    passedLevels: 1,
  },
};

/**
 * Salle des jeux de l'interface seule : les réponses réelles exportées de market-engine (le
 * premier niveau réussi, la partie après dix séances). La vraie partie, jouée jusqu'au rapport,
 * est vérifiée par le parcours sur la plateforme démarrée (game-room.spec.ts).
 */
interface ExportedRun {
  sessions: { session: number; closes: Record<string, string> }[];
}

/**
 * Les bougies de la partie exportée (EXT-82), comme market-engine les calcule pour un scénario
 * généré : ouverture sur la clôture précédente, clôture de la séance.
 */
function candlesOf(run: ExportedRun) {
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
            const [low, high] = Number(open) <= Number(close) ? [open, close] : [close, open];
            return [code, { open, high, low, close }];
          }),
        );
        return { session: item.session, day: null, candles };
      }),
  };
}

async function mockCandles(page: Page, run: ExportedRun): Promise<void> {
  await page.route(
    `**/api/v1/market/scenario-runs/${game.started.scenarioRunId}/candles`,
    (route) => route.fulfill({ json: candlesOf(run) }),
  );
}

export async function mockGameRoom(page: Page): Promise<void> {
  await page.route("**/api/v1/market/game-room", (route) =>
    route.fulfill({ json: game.roomAfterPass }),
  );
  await page.route(`**/api/v1/market/game-room/runs/${INTERFACE_GAME_RUN_ID}`, (route) =>
    route.fulfill({ json: game.playing }),
  );
  await page.route(/\/api\/v1\/market\/game-room\/runs\/[^/]+\/tools/, (route) =>
    route.fulfill({ json: game.tools }),
  );
  await page.route(`**/api/v1/market/scenario-runs/${game.started.scenarioRunId}`, (route) =>
    route.fulfill({ json: game.playingScenario }),
  );
  await mockCandles(page, game.playingScenario);
  await page.route("**/api/v1/arena/game-room/leaderboard", (route) =>
    route.fulfill({ json: INTERFACE_LEADERBOARD }),
  );
  // Le guide de l'Arène (EXT-83), réduit à l'onglet de la Salle des jeux
  await page.route("**/api/v1/arena/guide", (route) =>
    route.fulfill({
      json: {
        answers: [
          { question: "Qu'est-ce que l'Arène ?", answer: "Concours, défis et classements." },
        ],
        tabs: [
          {
            code: "salle-des-jeux",
            title: "Salle des jeux",
            purpose: "Vous êtes dans le classement de la Salle des jeux.",
            steps: [{ title: "Jouer", text: "Un niveau de la Salle des jeux." }],
          },
        ],
        choices: [{ choice: "Score cumulé", why: "Chaque niveau réussi compte." }],
      },
    }),
  );
}

/** La même partie, terminée et jugée : le rapport de fin de niveau. */
export async function mockFinishedGameRun(page: Page): Promise<void> {
  await page.route(`**/api/v1/market/game-room/runs/${INTERFACE_GAME_RUN_ID}`, (route) =>
    route.fulfill({ json: game.passed }),
  );
  await page.route(`**/api/v1/market/scenario-runs/${game.started.scenarioRunId}`, (route) =>
    route.fulfill({ json: game.finishedScenario }),
  );
  await mockCandles(page, game.finishedScenario);
}
