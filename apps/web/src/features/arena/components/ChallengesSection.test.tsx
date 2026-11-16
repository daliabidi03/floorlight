import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import {
  arenaHandlers,
  FAKE_INSTRUCTOR_CHALLENGES,
  FAKE_TRADER_CHALLENGES,
} from "@/test/fake-arena";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

function open(path: string, handlers: Record<string, FakeHandler> = {}) {
  stubPlatform({ ...sessionHandlers(TRADER), ...arenaHandlers(), ...handlers });
  return renderAppAt(path);
}

describe("L'Arène : défis et badges (FOR-06)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("chaque défi montre son badge, sa progression et, s'il est réussi, sa date", async () => {
    await open("/arena?onglet=defis");

    const list = await screen.findByRole("list", { name: "Défis" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(
      FAKE_TRADER_CHALLENGES.challenges.length,
    );
    expect(screen.getByText("3 badges sur 9")).toBeVisible();
    const firstTrade = within(list).getByRole("heading", { name: "Premier ordre" }).closest("li");
    expect(firstTrade).not.toBeNull();
    expect(
      within(firstTrade as HTMLElement).getByText(/^Gagné le \d{2}\/\d{2}\/\d{4}$/),
    ).toBeVisible();
    expect(
      screen.getByRole("progressbar", { name: "Progression : Dix ordres exécutés" }),
    ).toHaveAttribute("aria-valuetext", "3 sur 10");
    // Pas encore gagné : aucune date, la progression le dit (EXT-113)
    const podium = within(list).getByRole("heading", { name: "Sur le podium" }).closest("li");
    expect(within(podium as HTMLElement).queryByText(/^Gagné le/)).toBeNull();
    expect(
      within(podium as HTMLElement).getByRole("progressbar", {
        name: "Progression : Sur le podium",
      }),
    ).toHaveAttribute("aria-valuetext", "0 sur 1");
  });

  it("on passe des concours aux défis par l'onglet, et l'adresse le garde", async () => {
    const user = userEvent.setup();
    const { router } = await open("/arena");

    await user.click(await screen.findByRole("tab", { name: "Défis et badges" }));

    expect(await screen.findByRole("list", { name: "Défis" })).toBeVisible();
    expect(router.state.location.search).toBe("?onglet=defis");
  });

  it("sans badge, chaque défi reste à gagner ; en panne, l'écran propose de réessayer", async () => {
    await open("/arena?onglet=defis", {
      "GET /api/v1/me/challenges": () => jsonResponse(200, FAKE_INSTRUCTOR_CHALLENGES),
    });
    expect(await screen.findByText("0 badge sur 9")).toBeVisible();
    expect(screen.queryByText(/^Gagné le/)).toBeNull();
    vi.unstubAllGlobals();

    await open("/arena?onglet=defis", {
      "GET /api/v1/me/challenges": () =>
        jsonResponse(503, { status: 503, code: "UNAVAILABLE", detail: "Service indisponible." }),
    });
    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeVisible();
  });
});
