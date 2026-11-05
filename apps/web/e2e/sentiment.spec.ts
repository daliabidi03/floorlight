import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { ADMIN_ACCOUNT, collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

const ANALYSIS_TIMEOUT_MS = 8 * 60_000;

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

    await page.goto("/admin/ai-models");
    const panel = page.getByRole("region", { name: "Sentiment des actualités" });
    await panel.getByRole("button", { name: "Analyser les nouveaux titres" }).click();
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

    await page.goto("/markets/KO");
    const card = page.getByRole("region", { name: "Ce que disent les actualités" });
    await card.scrollIntoViewIfNeeded();
    await expect(card.getByText(/titres? analysés?|Pas de titre analysé/).first()).toBeVisible({
      timeout: 20_000,
    });
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    expect(consoleProblems).toEqual([]);
  });
});
