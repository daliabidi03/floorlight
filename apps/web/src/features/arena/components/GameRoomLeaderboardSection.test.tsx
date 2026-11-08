import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { arenaHandlers } from "@/test/fake-arena";
import { FAKE_GAME_LEADERBOARD } from "@/test/fake-game-room";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const LEADERBOARD = "GET /api/v1/arena/game-room/leaderboard";

function open(handlers: Record<string, FakeHandler>) {
  stubPlatform({ ...sessionHandlers(TRADER), ...arenaHandlers(), ...handlers });
  return renderAppAt("/arena?onglet=salle-des-jeux");
}

describe("L'Arène : classement de la Salle des jeux (EXT-40)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("classe les joueurs par score, ma ligne marquée, les égalités au même rang", async () => {
    await open({ [LEADERBOARD]: () => jsonResponse(200, FAKE_GAME_LEADERBOARD) });

    const table = await screen.findByRole("table", { name: "Classement de la Salle des jeux" });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows.map((row) => within(row).getAllByRole("cell")[0]?.textContent)).toEqual([
      "1er",
      "2e",
      "2e",
    ]);
    expect(within(table).getByText("Marie T. (vous)")).toBeVisible();
    expect(screen.getByRole("tab", { name: "Salle des jeux", selected: true })).toBeVisible();
  });

  it("invite à jouer quand personne n'a encore réussi de niveau", async () => {
    await open({
      [LEADERBOARD]: () =>
        jsonResponse(200, { asOf: "2026-11-08T09:30:00Z", playerCount: 0, top: [], me: null }),
    });

    expect(await screen.findByText("Personne n'a encore réussi de niveau")).toBeVisible();
    expect(screen.getByRole("link", { name: "Jouer le premier niveau" })).toHaveAttribute(
      "href",
      "/game-room",
    );
  });

  it("dit clairement que le classement ne répond pas", async () => {
    await open({
      [LEADERBOARD]: () =>
        jsonResponse(503, {
          title: "Service indisponible",
          status: 503,
          detail: "Le classement de la Salle des jeux ne répond pas ; réessayez dans un instant.",
          code: "GAME_ROOM_UNAVAILABLE",
        }),
    });

    expect(
      await screen.findByText(
        "Le classement de la Salle des jeux ne répond pas ; réessayez dans un instant.",
      ),
    ).toBeVisible();
  });
});
