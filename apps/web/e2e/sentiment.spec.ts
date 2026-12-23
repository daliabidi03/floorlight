import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { ADMIN_ACCOUNT, collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

const ANALYSIS_TIMEOUT_MS = 8 * 60_000;
const EXPLANATION_TIMEOUT_MS = 2 * 60_000;

/**
 * Sentiment sur la plateforme démarrée (IA-SNT-01, IA-SNT-02, ADM-07) : l'administrateur lance
 * l'analyse des nouveaux titres et lit les mesures par langue ; la fiche d'un actif et l'onglet
 * des actualités montrent le résultat. Les titres changent : seule la forme est vérifiée.
 */
test.describe("sentiment sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("de l'analyse à la lecture", ADMIN_ACCOUNT, async ({ page }) => {
    test.setTimeout(ANALYSIS_TIMEOUT_MS + 60_000);
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");

    // Une famille de modèles par onglet (EXT-243, A.2 n° 9)
    await page.goto("/admin/ai-models?onglet=sentiment");
    const panel = page.getByRole("region", { name: "Sentiment des actualités" });
    await panel.getByRole("button", { name: "Analyser les titres" }).click();
    await expect(panel.getByText("Terminé").first()).toBeVisible({ timeout: ANALYSIS_TIMEOUT_MS });
    const scores = panel.getByRole("table", { name: "Mesures du sentiment par langue" });
    await expect(scores).toContainText("Français");
    await expect(scores).toContainText("Anglais");

    await page.goto("/markets#actualites");
    const themes = page.getByRole("region", { name: "Thèmes en hausse" });
    await expect(themes.getByText(/titres depuis le|Aucun thème ne ressort/)).toBeVisible();
    const market = page.getByRole("region", { name: "Sentiment du marché" });
    await expect(market.getByText(/titres? analysés?/).first()).toBeVisible();
    await expect(market.getByRole("note")).toContainText("Simulation éducative");

    await page.goto("/markets/KO?onglet=actualites");
    const card = page.getByRole("region", { name: "Ce que disent les actualités" });
    await card.scrollIntoViewIfNeeded();
    await expect(card.getByText(/titres? analysés?|Pas de titre analysé/).first()).toBeVisible({
      timeout: 20_000,
    });
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    expect(consoleProblems).toEqual([]);
  });

  test(
    "le poids de chaque mot d'un titre, calculé à la demande",
    ADMIN_ACCOUNT,
    async ({ page }) => {
      test.setTimeout(EXPLANATION_TIMEOUT_MS + 60_000);
      const consoleProblems = collectConsoleProblems(page);
      await signIn(page, "admin@floorlight.test");
      await page.goto("/markets/KO?onglet=actualites");

      const card = page.getByRole("region", { name: "Ce que disent les actualités" });
      await card.scrollIntoViewIfNeeded();
      await card
        .getByRole("button", { name: /^Pourquoi ce score \?/ })
        .first()
        .click();
      const dialog = page.getByRole("dialog");
      // Pendant que l'explication déjà calculée se lit, le bouton est là mais désactivé : on attend
      // le bouton actif (rien de calculé) ou le résultat, jamais le bouton désactivé (course du 14/11)
      const start = dialog
        .getByRole("button", { name: "Expliquer ce titre" })
        .and(dialog.locator("button:enabled"));
      const result = dialog.getByRole("heading", { name: "Le poids de chaque mot" });
      await expect(start.or(result)).toBeVisible({ timeout: 20_000 });
      if (await start.isVisible()) {
        await start.click();
      }
      await expect(result).toBeVisible({ timeout: EXPLANATION_TIMEOUT_MS });
      await expect(dialog.getByText(/valeur de base/)).toBeVisible();
      expect(consoleProblems).toEqual([]);
    },
  );
});
