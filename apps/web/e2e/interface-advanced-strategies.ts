import type { Page } from "@playwright/test";

import hedgeLab from "../src/test/fixtures/hedge-lab.json" with { type: "json" };
import optionLab from "../src/test/fixtures/option-lab.json" with { type: "json" };

/**
 * Stratégies avancées de l'interface seule : les réponses réelles exportées du moteur de marché
 * (call couvert et straddle sur Coca-Cola ; pétrole WTI couvert par du Brent). Les vrais calculs
 * sont vérifiés par les parcours sur la plateforme démarrée.
 */
export async function mockAdvancedStrategies(page: Page): Promise<void> {
  await page.route("**/api/v1/market/option-strategies", (route) =>
    route.fulfill({ json: optionLab.strategies }),
  );
  await page.route("**/api/v1/market/option-strategies/evaluate", (route) => {
    const request = route.request().postDataJSON() as { strategy: string };
    return route.fulfill({
      json: request.strategy === "STRADDLE" ? optionLab.straddle : optionLab.coveredCall,
    });
  });
  await page.route("**/api/v1/market/hedges/evaluate", (route) =>
    route.fulfill({ json: hedgeLab.hedge }),
  );
}
