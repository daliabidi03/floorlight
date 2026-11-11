import type {
  ChallengesResponse,
  CompetitionResponse,
  LeaderboardResponse,
  PortfolioResponse,
} from "@/shared/lib/api/generated/core-api";

import type { FakeHandler } from "./fake-api";
import arena from "./fixtures/arena.json" with { type: "json" };
import challenges from "./fixtures/challenges.json" with { type: "json" };
import { jsonResponse } from "./render";

/**
 * Une vraie Arène (core-api du 03/11/2026) : trois concours écrits par le formateur de
 * démonstration (en cours, à venir, terminé et figé), le trader de démonstration inscrit aux
 * trois et l'administrateur aux deux premiers ; vus par le trader, puis par le formateur.
 */
export const FAKE_TRADER_COMPETITIONS = arena.traderList as CompetitionResponse[];
export const FAKE_INSTRUCTOR_COMPETITIONS = arena.instructorList as CompetitionResponse[];
export const FAKE_RUNNING_BOARD = arena.running as LeaderboardResponse;
export const FAKE_UPCOMING_BOARD = arena.upcoming as LeaderboardResponse;
export const FAKE_FINISHED_BOARD = arena.finished as LeaderboardResponse;
export const FAKE_COMPETITION_PORTFOLIO = arena.competitionPortfolio as PortfolioResponse;
/** Les refus du serveur : inscription en double, concours trop court. */
export const FAKE_ALREADY_JOINED = arena.alreadyJoined;
export const FAKE_INVALID_COMPETITION = arena.invalid;

/**
 * Les défis réels (core-api du 03/11/2026) : le trader de démonstration, trois badges gagnés ; le
 * formateur, aucun.
 */
export const FAKE_TRADER_CHALLENGES = challenges.trader as ChallengesResponse;
export const FAKE_INSTRUCTOR_CHALLENGES = challenges.instructor as ChallengesResponse;

const ROUTE = "/api/v1/competitions";

/** La liste et les classements, tels que le serveur les a renvoyés. */
/** Le guide de l'Arène, réduit, comme core-api le donne (EXT-83). */
export const FAKE_ARENA_GUIDE = {
  answers: [
    { question: "Qu'est-ce que l'Arène ?", answer: "L'endroit où l'on se mesure aux autres." },
    { question: "Comment ça marche ?", answer: "Le même capital, sur les mêmes dates." },
  ],
  tabs: [
    {
      code: "concours",
      title: "Concours",
      purpose: "Vous êtes dans les concours : on s'y mesure aux autres élèves.",
      steps: [
        { title: "Choisir", text: "Un concours ouvert." },
        { title: "S'inscrire", text: "Un portefeuille du concours est créé." },
        { title: "Trader", text: "Passer ses ordres dans ce portefeuille." },
        { title: "Suivre", text: "Son rang et son score." },
        { title: "Finir", text: "Le classement final est figé." },
      ],
    },
    {
      code: "defis",
      title: "Défis et badges",
      purpose: "Vous êtes dans les défis : on s'y mesure à soi-même.",
      steps: [{ title: "Lire le défi", text: "Ce qu'il demande." }],
    },
  ],
  choices: [
    {
      choice: "Score = rendement − 50 % de la plus forte baisse",
      why: "Une grosse chute coûte des places.",
    },
  ],
};

export function arenaHandlers(
  competitions: CompetitionResponse[] = FAKE_TRADER_COMPETITIONS,
): Record<string, FakeHandler> {
  const boards = [FAKE_RUNNING_BOARD, FAKE_UPCOMING_BOARD, FAKE_FINISHED_BOARD];
  return {
    [`GET ${ROUTE}`]: () => jsonResponse(200, competitions),
    "GET /api/v1/me/challenges": () => jsonResponse(200, FAKE_TRADER_CHALLENGES),
    "GET /api/v1/arena/guide": () => jsonResponse(200, FAKE_ARENA_GUIDE),
    ...Object.fromEntries(
      boards.map((board) => [
        `GET ${ROUTE}/${board.competition.id}/leaderboard`,
        () => jsonResponse(200, board),
      ]),
    ),
  };
}
