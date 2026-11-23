import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createAppQueryClient } from "@/shared/lib/query-client";
import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { marketHandlers, quoteHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

/** Les huit lectures séparées que l'ouverture remplace (ADR-094). */
const SEPARATE_READS = [
  "/api/v1/me",
  "/api/v1/me/preferences",
  "/api/v1/me/avatar",
  "/api/v1/me/watchlist",
  "/api/v1/me/price-alerts",
  "/api/v1/me/notifications/unread-count",
  "/api/v1/market/status",
  "/api/v1/market/markets",
];

const TRADER = fakeAccount({
  email: "trader@floorlight.test",
  displayName: "Trader (démo)",
  accountType: "CLIENT",
  roles: ["TRADER"],
  permissions: TRADER_PERMISSIONS,
});

/** La partie de la barre du haut, en plus de la session : photo, suivi, cloche et alertes. */
const TOP_BAR_HANDLERS = {
  "GET /api/v1/me/avatar": () =>
    jsonResponse(200, { kind: "GALLERY", galleryKey: "fox", updatedAt: "2026-11-18T08:00:00Z" }),
  "GET /api/v1/me/watchlist": () => jsonResponse(200, { items: [], limit: 50 }),
  "GET /api/v1/me/price-alerts": () => jsonResponse(200, []),
  "GET /api/v1/me/notifications/unread-count": () => jsonResponse(200, { unreadCount: 3 }),
};

/** Les chemins demandés, dans l'ordre, sans les paramètres. */
function requestedPaths(fetchSpy: ReturnType<typeof stubPlatform>): string[] {
  return fetchSpy.mock.calls.map(([input]) => new URL(input, "http://localhost").pathname);
}

describe("l'ouverture de l'application en une lecture groupée (NFR-01, ADR-094)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("lit compte, préférences, photo, suivi, cloche, alertes et marché en trois requêtes, sans les relire", async () => {
    const fetchSpy = stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...quoteHandlers(),
      ...TOP_BAR_HANDLERS,
    });

    // Le cache de l'application : la fraîcheur des données compte ici
    await renderAppAt("/structuring", createAppQueryClient());
    expect(
      await screen.findByRole("heading", { level: 1, name: "Structuration financière" }),
    ).toBeVisible();

    const paths = requestedPaths(fetchSpy);
    expect(paths.filter((path) => path === "/api/v1/me/startup")).toHaveLength(1);
    expect(paths.filter((path) => path === "/api/v1/me/notifications/summary")).toHaveLength(1);
    expect(paths.filter((path) => path === "/api/v1/market/opening")).toHaveLength(1);
    expect(paths.filter((path) => SEPARATE_READS.includes(path))).toEqual([]);
    // La cloche montre le compte venu de la lecture groupée
    expect(await screen.findByRole("button", { name: "Notifications : 3 non lues" })).toBeVisible();
  });

  it("relit chaque partie seule si la lecture groupée échoue", async () => {
    const fetchSpy = stubPlatform({
      ...sessionHandlers(TRADER),
      ...TOP_BAR_HANDLERS,
      "GET /api/v1/me/startup": () => jsonResponse(503, { status: 503 }),
    });

    await renderAppAt("/structuring");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Structuration financière" }),
    ).toBeVisible();
    expect(requestedPaths(fetchSpy)).toContain("/api/v1/me");
    expect(requestedPaths(fetchSpy)).toContain("/api/v1/me/preferences");
  });
});
