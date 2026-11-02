import type { Page } from "@playwright/test";

import optionLab from "../src/test/fixtures/option-lab.json" with { type: "json" };

/**
 * Laboratoire des options de l'interface seule : les réponses réelles exportées du moteur de marché
 * (call couvert et straddle sur Coca-Cola). Le vrai calcul est vérifié par les parcours sur la
 * plateforme démarrée.
 */
export async function mockOptionLab(page: Page): Promise<void> {
  await page.route("**/api/v1/market/option-strategies", (route) =>
    route.fulfill({ json: optionLab.strategies }),
  );
  await page.route("**/api/v1/market/option-strategies/evaluate", (route) => {
    const request = route.request().postDataJSON() as { strategy: string };
    return route.fulfill({
      json: request.strategy === "STRADDLE" ? optionLab.straddle : optionLab.coveredCall,
    });
  });
}
