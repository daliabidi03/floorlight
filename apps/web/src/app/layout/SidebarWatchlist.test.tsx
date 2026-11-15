import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { marketHandlers, quoteHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const WATCHING_COLA = {
  items: [
    {
      symbol: "KO",
      name: "Coca-Cola",
      assetClass: "EQUITY",
      currency: "USD",
      addedAt: "2026-11-13T08:00:00Z",
    },
  ],
  limit: 50,
};

async function showSidebar(watchlist: object) {
  const fetchSpy = stubPlatform({
    ...sessionHandlers(TRADER),
    ...marketHandlers(),
    ...quoteHandlers(),
    "GET /api/v1/me/watchlist": () => jsonResponse(200, watchlist),
  });
  await renderAppAt("/transactions");
  // La liste a été lue : ce qui suit la montre, ou constate qu'elle ne montre rien
  await waitFor(() => {
    expect(fetchSpy).toHaveBeenCalledWith("/api/v1/me/watchlist", expect.anything());
  });
}

describe("Ma liste, au bas de la barre latérale (EXT-89, demande du 14/11/2026)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("vide, elle ne montre rien : ni titre ni phrase", async () => {
    await showSidebar({ items: [], limit: 50 });

    expect(await screen.findByRole("link", { name: /Marchés/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Ma liste" })).toBeNull();
    expect(screen.queryByText(/Suivez un instrument/)).toBeNull();
  });

  it("avec un instrument suivi, elle le montre et mène à sa fiche", async () => {
    await showSidebar(WATCHING_COLA);

    const list = await screen.findByRole("region", { name: "Ma liste" });
    expect(within(list).getByRole("link", { name: /KO/ })).toHaveAttribute("href", "/markets/KO");
  });
});
