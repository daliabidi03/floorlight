import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { ADMIN_ACCOUNT, collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

const TRAINING_TIMEOUT_MS = 4 * 60_000;

/**
 * Score des actifs sur la plateforme démarrée (IA-PRD-04, ADM-07, UI-09) : l'administrateur entraîne
 * le modèle commun, la fiche d'un instrument donne ses notes expliquées, et elles se gardent puis se
 * rouvrent dans « Mes analyses ». Les valeurs dépendent des données : seule leur forme est vérifiée.
 */
test.describe("score des actifs sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("du panier à la note gardée", ADMIN_ACCOUNT, async ({ page }) => {
    test.setTimeout(TRAINING_TIMEOUT_MS + 60_000);
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");

    // Une famille de modèles par onglet (EXT-243, A.2 n° 9)
    await page.goto("/admin/ai-models?onglet=scores");
    const models = page.getByRole("region", { name: "Score des actifs" });
    await models.getByRole("button", { name: "Nouvelle version" }).click();
    await expect(models.getByText("Terminé").first()).toBeVisible({ timeout: TRAINING_TIMEOUT_MS });
    await expect(models.getByRole("table", { name: "Versions du score des actifs" })).toContainText(
      "instruments",
    );

    await page.goto("/markets/KO?onglet=prediction");
    const card = page.getByRole("region", { name: "Risque et performance attendue" });
    await expect(card.getByText(/sur 100, /).first()).toBeVisible({ timeout: 20_000 });
    await expect(card.getByRole("note")).toContainText("Simulation éducative");
    await card.getByRole("radio", { name: "La performance" }).click();
    // L'analyse se fait page en haut : défilée par le clic, la carte (plus longue d'une ligne depuis
    // AUD-18) passait l'en-tête sous la barre collante de la fiche, un état de défilement, pas un
    // défaut de la carte (rapport EXT-240 § 5)
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);

    await card.getByRole("button", { name: "Garder dans Mes analyses" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Note gardée" })).toBeVisible();
    await page.goto("/my-analyses");
    // « Mes analyses » range chaque type dans son onglet (EXT-29, lot 5)
    await page.getByRole("tab", { name: "Signaux et notes" }).click();
    const kept = page.getByRole("table", { name: "Mes signaux et notes gardés" });
    await expect(kept).toContainText("KO");
    await kept
      .getByRole("button", { name: /Rouvrir/ })
      .first()
      .click();
    await expect(
      page.getByRole("dialog", { name: "Risque et performance attendue : KO" }),
    ).toContainText("sur 100, ");
    expect(consoleProblems).toEqual([]);
  });
});
