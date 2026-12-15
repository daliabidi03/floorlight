import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DashboardResponse, WatchlistResponse } from "@/shared/lib/api/generated/core-api";
import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { marketHandlers, quoteHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const LAYOUT: DashboardResponse = {
  widgets: [
    { code: "WATCHLIST", label: "Ma liste de suivi" },
    { code: "MARKET_HEATMAP", label: "Carte de chaleur" },
  ],
  isDefault: false,
  available: [
    { code: "WATCHLIST", label: "Ma liste de suivi" },
    { code: "MARKET_HEATMAP", label: "Carte de chaleur" },
    { code: "ECONOMIC_CALENDAR", label: "Calendrier macroéconomique" },
  ],
};
const WATCHING_AIRBUS: WatchlistResponse = {
  items: [
    {
      symbol: "AIR",
      name: "Airbus",
      assetClass: "EQUITY",
      currency: "EUR",
      addedAt: "2026-11-08T08:00:00Z",
    },
  ],
  limit: 50,
};
const WATCHING_NOTHING: WatchlistResponse = { items: [], limit: 50 };

async function showDashboard(handlers: Record<string, FakeHandler>) {
  const fetchSpy = stubPlatform({
    ...sessionHandlers(TRADER),
    ...marketHandlers(),
    ...quoteHandlers(),
    "GET /api/v1/portfolios": () => jsonResponse(200, []),
    "GET /api/v1/me/dashboard": () => jsonResponse(200, LAYOUT),
    ...handlers,
  });
  await renderAppAt("/dashboard?vue=detail");
  // EXT-201 : sans portefeuille, les widgets de marché sont repliés dans « Mes widgets »
  await userEvent.setup().click(await screen.findByRole("button", { name: "Mes widgets" }));
  return fetchSpy;
}

describe("Tableau de bord : liste de suivi et carte de chaleur (EXT-42)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("suit Airbus en direct, et le retire de la liste", async () => {
    const user = userEvent.setup();
    const fetchSpy = await showDashboard({
      "GET /api/v1/me/watchlist": () => jsonResponse(200, WATCHING_AIRBUS),
      "DELETE /api/v1/me/watchlist/AIR": () => jsonResponse(200, WATCHING_NOTHING),
    });

    const watched = await screen.findByRole("list", { name: "Instruments suivis" });
    expect(within(watched).getByText("Airbus")).toBeVisible();
    expect(await within(watched).findByText(/1,16/)).toBeVisible();
    expect(screen.getByText("1 sur 50 instruments suivis.")).toBeVisible();

    await user.click(within(watched).getByRole("button", { name: "Ne plus suivre AIR" }));

    expect(await screen.findByText("Aucun instrument suivi")).toBeVisible();
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/v1/me/watchlist/AIR",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("invite à suivre un instrument quand la liste est vide", async () => {
    await showDashboard({
      "GET /api/v1/me/watchlist": () => jsonResponse(200, WATCHING_NOTHING),
    });

    expect(await screen.findByText("Aucun instrument suivi")).toBeVisible();
    expect(screen.getByRole("link", { name: "Parcourir les marchés" })).toHaveAttribute(
      "href",
      "/markets",
    );
  });

  it("teinte chaque instrument vedette selon sa variation, avec la flèche et le signe", async () => {
    await showDashboard({
      "GET /api/v1/me/watchlist": () => jsonResponse(200, WATCHING_NOTHING),
    });

    const equities = await screen.findByRole("region", { name: "Actions" });
    const airbus = await within(equities).findByRole("link", { name: /^AIR/ });
    // -1,16 % : deuxième palier de baisse ; le sens se lit aussi au signe
    expect(airbus).toHaveClass("bg-loss/20");
    expect(airbus).toHaveTextContent(/-1,16/);
    expect(airbus).toHaveAttribute("href", "/markets/AIR");
    await waitFor(() => {
      expect(screen.getByRole("region", { name: "Devises" })).toBeVisible();
    });
  });

  it("dit pourquoi la liste de suivi ne s'affiche pas", async () => {
    await showDashboard({
      "GET /api/v1/me/watchlist": () =>
        jsonResponse(503, { title: "Indisponible", status: 503, detail: "Le cœur ne répond pas." }),
    });

    expect(await screen.findByText("Le cœur ne répond pas.")).toBeVisible();
  });
});
