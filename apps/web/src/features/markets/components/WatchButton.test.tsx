import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { WatchlistResponse } from "@/shared/lib/api/generated/core-api";
import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { fakeInstrumentDetail, marketHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const COCA = fakeInstrumentDetail({ symbol: "KO", name: "Coca-Cola" });
const EMPTY: WatchlistResponse = { items: [], limit: 50 };
const WATCHING_COCA: WatchlistResponse = {
  items: [
    {
      symbol: "KO",
      name: "Coca-Cola",
      assetClass: "EQUITY",
      currency: "USD",
      addedAt: "2026-11-08T08:00:00Z",
    },
  ],
  limit: 50,
};

describe("Suivre un instrument depuis sa fiche (EXT-42)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ajoute Coca-Cola à la liste de suivi, puis l'en retire", async () => {
    const user = userEvent.setup();
    const fetchSpy = stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers([COCA]),
      "GET /api/v1/me/watchlist": () => jsonResponse(200, EMPTY),
      // La fiche lit aussi les alertes de prix (EXT-53)
      "GET /api/v1/me/price-alerts": () => jsonResponse(200, []),
      "PUT /api/v1/me/watchlist/KO": () => jsonResponse(200, WATCHING_COCA),
      "DELETE /api/v1/me/watchlist/KO": () => jsonResponse(200, EMPTY),
    });
    await renderAppAt("/markets/KO");

    const follow = await screen.findByRole("button", { name: "Suivre", pressed: false });
    await user.click(follow);

    expect(await screen.findByRole("button", { name: "Suivi", pressed: true })).toBeEnabled();
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/v1/me/watchlist/KO",
      expect.objectContaining({ method: "PUT" }),
    );
    await user.click(screen.getByRole("button", { name: "Suivi" }));
    expect(await screen.findByRole("button", { name: "Suivre", pressed: false })).toBeEnabled();
  });

  it("dit pourquoi un instrument de plus ne peut pas être suivi", async () => {
    const user = userEvent.setup();
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers([COCA]),
      "GET /api/v1/me/watchlist": () => jsonResponse(200, EMPTY),
      // La fiche lit aussi les alertes de prix (EXT-53)
      "GET /api/v1/me/price-alerts": () => jsonResponse(200, []),
      "PUT /api/v1/me/watchlist/KO": () =>
        jsonResponse(422, {
          title: "Règle non respectée",
          status: 422,
          code: "WATCHLIST_FULL",
          detail:
            "Votre liste de suivi compte déjà 50 instruments : retirez-en un pour en ajouter un autre.",
        }),
    });
    await renderAppAt("/markets/KO");

    await user.click(await screen.findByRole("button", { name: "Suivre" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Votre liste de suivi compte déjà 50 instruments",
    );
  });
});
