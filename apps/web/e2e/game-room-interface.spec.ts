import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { INTERFACE_GAME_RUN_ID, mockFinishedGameRun } from "./interface-game-room";
import {
  collectConsoleProblems,
  INTERFACE_MARKETS,
  isAgainstRunningStack,
  openAdminSession,
} from "./session";

/** Le mode des données de la salle simulée, lu seul ou avec l'ouverture (ADR-094). */
const SIMULATED_STATUS = {
  mode: "SIMULATED",
  source: "SIMULATED",
  isFeedRunning: true,
  isSessionScheduleEnforced: false,
  tickIntervalMs: 1000,
  replay: null,
  realDelayed: null,
};

/**
 * Le cadre de l'application, sans gateway : l'état du marché, le bandeau des cotations, la cloche
 * des notifications (EXT-53), qui demande son nombre de non lues sur chaque écran, et les alertes.
 */
async function mockFrame(page: Page): Promise<void> {
  await page.route("**/api/v1/me/notifications/unread-count", (route) =>
    route.fulfill({ json: { unreadCount: 0 } }),
  );
  await page.route("**/api/v1/market/status", (route) =>
    route.fulfill({ json: { ...SIMULATED_STATUS, heartbeatAt: new Date().toISOString() } }),
  );
  await page.route(/\/api\/v1\/quotes\?/, (route) => route.fulfill({ json: [] }));
  // La puce « Alertes » de la barre du haut (EXT-89) lit les alertes de prix sur chaque écran
  await page.route("**/api/v1/me/price-alerts", (route) => route.fulfill({ json: [] }));
  // Les mêmes, lues ensemble à l'ouverture (ADR-094)
  await page.route("**/api/v1/me/notifications/summary", (route) =>
    route.fulfill({ json: { unreadCount: 0, priceAlerts: [] } }),
  );
  await page.route("**/api/v1/market/opening", (route) =>
    route.fulfill({
      json: {
        status: { ...SIMULATED_STATUS, heartbeatAt: new Date().toISOString() },
        markets: INTERFACE_MARKETS,
      },
    }),
  );
}

/**
 * La Salle des jeux, interface seule (EXT-37 à EXT-41) : la salle, une partie en cours avec ses
 * outils, le rapport de fin de niveau et le classement de l'Arène, sur les réponses réelles
 * exportées de market-engine. Aucune violation d'accessibilité, console propre.
 */
test.describe("Salle des jeux, interface seule", () => {
  test.skip(isAgainstRunningStack, "La vraie partie est jouée par game-room.spec.ts.");

  test.beforeEach(async ({ page }) => {
    await openAdminSession(page);
    await mockFrame(page);
  });

  test("la salle, une partie en cours et ses outils", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await page.goto("/game-room");

    await expect(page.getByRole("heading", { level: 1, name: "Salle des jeux" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Rejouer le niveau 1 : Le marché tranquille" }),
    ).toBeVisible();
    const roomAxe = await analyzeAccessibility(page);
    expect(roomAxe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);

    await page.goto(`/game-room/runs/${INTERFACE_GAME_RUN_ID}`);
    await expect(page.getByRole("meter", { name: "Perte depuis le plus haut" })).toBeVisible();
    await expect(
      page
        .getByRole("region", { name: "Outils du joueur" })
        .getByRole("table", { name: "Le cours dans cinq séances, selon chaque modèle" }),
    ).toBeVisible();
    const runAxe = await analyzeAccessibility(page);
    expect(runAxe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    expect(consoleProblems).toEqual([]);
  });

  test("le rapport de fin de niveau et le classement de l'Arène", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await mockFinishedGameRun(page);
    await page.goto(`/game-room/runs/${INTERFACE_GAME_RUN_ID}`);

    const report = page.getByRole("region", { name: "Niveau réussi" });
    await expect(report.getByRole("link", { name: "Niveau suivant" })).toBeVisible();
    const reportAxe = await analyzeAccessibility(page);
    expect(reportAxe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);

    await page.goto("/arena?onglet=salle-des-jeux");
    await expect(
      page.getByRole("table", { name: "Classement de la Salle des jeux" }),
    ).toContainText("Admin (démo) (vous)");
    const arenaAxe = await analyzeAccessibility(page);
    expect(arenaAxe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    expect(consoleProblems).toEqual([]);
  });
});
