import type { Page } from "@playwright/test";

import type { StatisticsResponse } from "../src/shared/lib/api/generated/core-api";

/** Les statistiques du jour, telles que le pilotage de l'administrateur les lit. */
const STATISTICS: StatisticsResponse = {
  firstDay: "2026-11-27",
  lastDay: "2026-11-27",
  population: "REAL",
  activeClients: { today: 0, last7Days: 0, last30Days: 0 },
  days: [],
  volumes: [],
  tradedByCurrency: [],
  topInstruments: [],
  riskAlerts: [],
  moduleUsage: [],
  performance: [],
  closedUntil: "2026-11-27T00:00:00Z",
  computedAt: "2026-11-27T21:05:12Z",
};

/**
 * Les lectures du tableau de bord de l'administrateur (EXT-242 § 6, EXT-243 D.2) : comptes par
 * rôle, journal d'audit, statistiques et usage de Dali. Sans elles, chaque bloc finissait par dire
 * « Impossible d'afficher ces données » après ses nouvelles tentatives, et la mesure du texte
 * comptait ces messages quand elle tombait après : l'échec intermittent de text-density-app.
 */
export async function mockAdminDashboard(page: Page, delayMs = 0): Promise<void> {
  // Une réponse lente, au besoin : le test d'EXT-243 D.2 mesure après leur arrivée tardive
  const later = () =>
    new Promise<void>((resolve) => {
      setTimeout(resolve, delayMs);
    });
  await page.route("**/api/v1/admin/users/summary", async (route) => {
    await later();
    await route.fulfill({
      json: {
        activeByRole: { ADMIN: 1, INSTRUCTOR: 1, ANALYST: 1, TRADER: 12 },
        createdRecently: 2,
        windowDays: 7,
      },
    });
  });
  await page.route("**/api/v1/admin/audit-logs?**", async (route) => {
    await later();
    await route.fulfill({ json: { items: [], page: 0, size: 5, totalCount: 0 } });
  });
  await page.route("**/api/v1/admin/statistics/dali", async (route) => {
    await later();
    await route.fulfill({
      json: {
        conversationCount: 4,
        exchangeCount: 12,
        userCount: 3,
        isModelEnabled: false,
        models: [],
      },
    });
  });
  await page.route(/\/api\/v1\/admin\/statistics(\?.*)?$/, async (route) => {
    await later();
    await route.fulfill({ json: STATISTICS });
  });
}

/** Les adresses des quatre lectures, pour attendre leurs réponses. */
export const ADMIN_DASHBOARD_READS: RegExp[] = [
  /\/api\/v1\/admin\/users\/summary$/,
  /\/api\/v1\/admin\/audit-logs\?/,
  /\/api\/v1\/admin\/statistics\/dali$/,
  /\/api\/v1\/admin\/statistics(\?.*)?$/,
];
