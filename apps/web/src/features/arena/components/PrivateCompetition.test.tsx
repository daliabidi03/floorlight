import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { arenaHandlers, FAKE_TRADER_COMPETITIONS } from "@/test/fake-arena";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const PRIVATE_COMPETITION = {
  ...FAKE_TRADER_COMPETITIONS[0],
  id: "prive",
  title: "Entre amis",
  isPrivate: true,
  isOpenForEntries: true,
  joinCode: "K7QM2XWP",
};

async function openArena(handlers: Record<string, FakeHandler>) {
  stubPlatform({ ...sessionHandlers(TRADER), ...arenaHandlers(), ...handlers });
  await renderAppAt("/arena");
  return screen.findByRole("region", { name: "Concours entre amis" });
}

describe("Concours privés entre amis (EXT-244)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ouvre un concours privé, puis montre son code à partager", async () => {
    const user = userEvent.setup();
    let sent: unknown = null;
    const panel = await openArena({
      "GET /api/v1/competitions": () =>
        jsonResponse(200, sent === null ? [] : [PRIVATE_COMPETITION]),
      "POST /api/v1/competitions/private": (init) => {
        sent = sentJson(init);
        return jsonResponse(201, PRIVATE_COMPETITION);
      },
    });
    await user.click(within(panel).getByRole("button", { name: "Créer un concours privé" }));
    await user.click(screen.getByRole("button", { name: "Créer et obtenir le code" }));
    expect(await screen.findByText("Titre : à remplir.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Titre"), "Entre amis");
    await user.click(screen.getByRole("button", { name: "Créer et obtenir le code" }));

    expect(await screen.findByText("K7QM-2XWP")).toBeInTheDocument();
    expect(screen.getByText("Privé")).toBeInTheDocument();
    expect(sent).toEqual({
      title: "Entre amis",
      days: 7,
      initialCapital: "100000",
      referenceCurrency: "USD",
    });
  });

  it("un code inconnu est dit à côté du champ", async () => {
    const user = userEvent.setup();
    const panel = await openArena({
      "POST /api/v1/competitions/private/entries": () =>
        jsonResponse(404, { status: 404, detail: "Aucun concours ne porte ce code." }),
    });
    await user.type(within(panel).getByLabelText("Code reçu"), "AAAA-AAAA");
    await user.click(within(panel).getByRole("button", { name: "Rejoindre" }));
    await waitFor(() => {
      expect(panel).toHaveTextContent("Aucun concours ne porte ce code.");
    });
  });
});
