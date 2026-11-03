import type { Page } from "@playwright/test";

import arena from "../src/test/fixtures/arena.json" with { type: "json" };
import challenges from "../src/test/fixtures/challenges.json" with { type: "json" };

/** Le concours de démonstration de l'interface seule : un vrai concours en cours. */
export const INTERFACE_COMPETITION_ID = arena.running.competition.id;

/**
 * Arène de l'interface seule : les réponses réelles exportées de core-api, vues par le formateur
 * de démonstration. Inscription, ordres et classement réels sont vérifiés par les parcours sur la
 * plateforme démarrée (arena.spec.ts).
 */
export async function mockArena(page: Page): Promise<void> {
  await page.route("**/api/v1/competitions", (route) =>
    route.fulfill({ json: arena.instructorList }),
  );
  await page.route("**/api/v1/me/challenges", (route) =>
    route.fulfill({ json: challenges.trader }),
  );
  for (const board of [arena.running, arena.upcoming, arena.finished]) {
    await page.route(`**/api/v1/competitions/${board.competition.id}/leaderboard`, (route) =>
      route.fulfill({ json: board }),
    );
  }
}
