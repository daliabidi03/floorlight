import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/**
 * Signaux de marché sur la plateforme démarrée (IA-PRD-03) : ils se calculent à la demande sur
 * l'historique réel, sans modèle à entraîner. Le chiffre exact dépend des données : le parcours
 * vérifie que la carte dit son régime, compare ses détecteurs et explique, ou dit pourquoi non.
 */
test.describe("signaux de marché sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un analyste lit le régime de KO et ses séances inhabituelles", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "analyste@floorlight.test");
    await page.goto("/markets/KO");

    const card = page.getByRole("region", { name: "Régime de marché et séances inhabituelles" });
    await expect(card.getByText(/^(Hausse|Baisse) (calme|agitée)$/)).toBeVisible({
      timeout: 20_000,
    });
    await expect(card.getByText(/séances jugées|plus d'un an d'historique/)).toBeVisible();
    await expect(card.getByRole("note")).toContainText("Simulation éducative");

    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    expect(consoleProblems).toEqual([]);
  });
});
