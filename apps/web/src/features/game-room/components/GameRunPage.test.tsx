import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { formatRate } from "@/shared/i18n/format";
import { getGetGameRoomLeaderboardQueryKey } from "@/shared/lib/api/generated/core-api";
import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import {
  FAKE_GAME_LEADERBOARD,
  FAKE_GAME_PASSED,
  FAKE_GAME_PLAYING,
  FAKE_GAME_STARTED,
  FAKE_SCENARIO_FINISHED,
  FAKE_SCENARIO_PLAYING,
  FAKE_SCENARIO_STARTED,
  FAKE_TOOLS,
  FAKE_TOOLS_EARLY,
  gameRunHandlers,
} from "@/test/fake-game-room";
import { createTestQueryClient, jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const RUN_PATH = `/game-room/runs/${FAKE_GAME_STARTED.id}`;

function open(handlers: Record<string, FakeHandler>) {
  const fetchSpy = stubPlatform({ ...sessionHandlers(TRADER), ...handlers });
  return { fetchSpy, rendered: renderAppAt(RUN_PATH) };
}

/** Espaces insécables de fr-FR remplacées, pour chercher un texte écrit. */
function plain(text: string | null): string {
  return (text ?? "").replace(/\u202f|\u00a0/g, " ");
}

describe("Une partie de la Salle des jeux (EXT-39 à EXT-41)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("suit la perte depuis le plus haut face à la perte autorisée, pendant la partie", async () => {
    open(gameRunHandlers(FAKE_GAME_PLAYING, FAKE_SCENARIO_PLAYING));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Le marché tranquille" }),
    ).toBeVisible();
    const meter = await screen.findByRole("meter", { name: "Perte depuis le plus haut" });
    expect(plain(meter.getAttribute("aria-valuetext"))).toBe(
      plain(`${formatRate(FAKE_GAME_PLAYING.drawdownSoFar, 1)} sur 15 % autorisés`),
    );
    expect(screen.getByText("Fictif")).toBeVisible();
    // La partie de scénario ordinaire : ses ordres et ses séances
    expect(screen.getByRole("button", { name: "Jouer 5 séances" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Niveau réussi" })).toBeNull();
  });

  it("donne l'avis des modèles, des stratégies et de l'agent, étiquetés synthétiques", async () => {
    open(gameRunHandlers(FAKE_GAME_PLAYING, FAKE_SCENARIO_PLAYING));

    const tools = await screen.findByRole("region", { name: "Outils du joueur" });
    expect(within(tools).getByText("Synthétique")).toBeVisible();
    const models = await within(tools).findByRole("table", {
      name: "Le cours dans cinq séances, selon chaque modèle",
    });
    expect(within(models).getAllByRole("row")).toHaveLength(FAKE_TOOLS.projections.length + 1);
    expect(within(models).getByText("Mouvement brownien géométrique")).toBeVisible();
    for (const strategy of FAKE_TOOLS.strategies) {
      expect(within(tools).getByText(strategy.name)).toBeVisible();
    }
    expect(within(tools).getByText("Être investi")).toBeVisible();
    expect(within(tools).getByText(FAKE_TOOLS.agent.explanation)).toBeVisible();
  });

  it("dit que les outils attendent quelques séances au départ", async () => {
    open(gameRunHandlers(FAKE_GAME_STARTED, FAKE_SCENARIO_STARTED, FAKE_TOOLS_EARLY));

    const tools = await screen.findByRole("region", { name: "Outils du joueur" });
    expect(await within(tools).findByText(FAKE_TOOLS_EARLY.agent.explanation)).toBeVisible();
    expect(within(tools).getAllByText("Attendre")).toHaveLength(FAKE_TOOLS_EARLY.strategies.length);
  });

  it("montre le rapport de fin de niveau et ouvre le niveau suivant", async () => {
    const { fetchSpy } = open({
      ...gameRunHandlers(FAKE_GAME_PASSED, FAKE_SCENARIO_FINISHED),
      "POST /api/v1/market/game-room/levels/la-rumeur/runs": () =>
        jsonResponse(201, { ...FAKE_GAME_STARTED, levelCode: "la-rumeur" }),
      "GET /api/v1/market/game-room": () => jsonResponse(200, {}),
    });

    const report = await screen.findByRole("region", { name: "Niveau réussi" });
    const happened = within(report).getByRole("region", { name: "Ce qui s'est passé et pourquoi" });
    expect(within(happened).getAllByRole("listitem")).toHaveLength(
      FAKE_GAME_PASSED.happened.length,
    );
    expect(
      within(report).getByRole("region", { name: "Ce que vous auriez pu mieux faire" }),
    ).toBeVisible();
    expect(within(report).getByText(String(FAKE_GAME_PASSED.score))).toBeVisible();
    expect(
      within(report).getByText("Simulation éducative — pas un conseil en investissement."),
    ).toBeVisible();

    // Le niveau suivant commence par son briefing (EXT-152) : aucune partie n'est lancée d'ici
    expect(within(report).getByRole("link", { name: "Niveau suivant" })).toHaveAttribute(
      "href",
      "/game-room?niveau=la-rumeur",
    );
    expect(fetchSpy).not.toHaveBeenCalledWith(
      "/api/v1/market/game-room/levels/la-rumeur/runs",
      expect.anything(),
    );
  });

  it("après une partie jugée, relit le classement de la salle lu avant la partie (EXT-239)", async () => {
    // Avant la correction, le résumé « Mon classement » lu sur la salle restait en cache : l'onglet
    // du classement de l'Arène montrait l'ancien classement, sans le joueur (série réelle, 25/11)
    const client = createTestQueryClient();
    const leaderboardKey = getGetGameRoomLeaderboardQueryKey();
    client.setQueryData(leaderboardKey, {
      status: 200,
      data: FAKE_GAME_LEADERBOARD,
      headers: new Headers(),
    });
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...gameRunHandlers(FAKE_GAME_PASSED, FAKE_SCENARIO_FINISHED),
      "GET /api/v1/market/game-room": () => jsonResponse(200, {}),
    });
    await renderAppAt(RUN_PATH, client);

    expect(await screen.findByRole("region", { name: "Niveau réussi" })).toBeVisible();
    await waitFor(() => {
      expect(client.getQueryState(leaderboardKey)?.isInvalidated).toBe(true);
    });
  });

  it("dit qu'une partie introuvable n'est pas la sienne", async () => {
    open({
      [`GET /api/v1/market/game-room/runs/${FAKE_GAME_STARTED.id}`]: () =>
        jsonResponse(404, {
          title: "Introuvable",
          status: 404,
          detail: "Aucune partie de ce nom parmi les vôtres.",
          code: "GAME_RUN_NOT_FOUND",
        }),
    });

    expect(await screen.findByText("Aucune partie de ce nom parmi les vôtres.")).toBeVisible();
  });
});
