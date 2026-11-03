import type { Page } from "@playwright/test";

import adminScenarios from "../src/test/fixtures/admin-scenarios.json" with { type: "json" };
import scenarios from "../src/test/fixtures/scenarios.json" with { type: "json" };

/** La partie de démonstration de l'interface seule : une vraie partie du krach, terminée. */
export const INTERFACE_RUN_ID = scenarios.finished.id;

/**
 * Scénarios de l'interface seule : les réponses réelles exportées du moteur de marché. Le vrai jeu
 * (cours générés, ordres, débriefing) est vérifié par les parcours sur la plateforme démarrée.
 */
export async function mockScenarios(page: Page): Promise<void> {
  await page.route("**/api/v1/market/scenarios", (route) =>
    route.fulfill({ json: scenarios.scenarios }),
  );
  await page.route("**/api/v1/market/scenario-runs", (route) =>
    route.fulfill({ json: scenarios.runs }),
  );
  await page.route(`**/api/v1/market/scenario-runs/${INTERFACE_RUN_ID}`, (route) =>
    route.fulfill({ json: scenarios.finished }),
  );
  await page.route("**/api/v1/market/admin/market-scenarios", (route) =>
    route.fulfill({ json: adminScenarios.list }),
  );
}
