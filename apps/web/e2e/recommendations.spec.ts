import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { marketOrder } from "./orders";
import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

const CALCULATION_TIMEOUT_MS = 2 * 60_000;

/**
 * Recommandations sur la plateforme démarrée (IA-PRD-02) : un client achète deux lignes, demande un
 * rééquilibrage et lit le gain attendu, la raison de chaque changement et le test sur le passé.
 * Les valeurs dépendent des cours : seule leur forme est vérifiée.
 */
test.describe("recommandations sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("de deux lignes à une proposition expliquée", async ({ page }) => {
    test.setTimeout(CALCULATION_TIMEOUT_MS + 90_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "reco");
    await page.goto("/portfolios");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Rééquilibrage");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Rééquilibrage" })).toBeVisible();
    const portfolioUrl = page.url();

    await marketOrder(page, "Acheter", "KO", "40");
    await marketOrder(page, "Acheter", "GC", "1");

    await page.goto(portfolioUrl);
    const card = page.getByRole("region", { name: "Recommandations" });
    await expect(card.getByText("Pas encore de proposition")).toBeVisible();
    await card.getByRole("button", { name: "Proposer un rééquilibrage" }).click();

    await expect(card.getByText(/le risque annuel passe de/)).toBeVisible({
      timeout: CALCULATION_TIMEOUT_MS,
    });
    await expect(card.getByRole("note")).toContainText("Simulation éducative");
    await expect(card.getByRole("heading", { name: "Pourquoi le risque change ?" })).toBeVisible();
    await expect(card.getByRole("table", { name: /Répartition proposée/ })).toContainText("KO");
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);

    await card.getByRole("button", { name: "Appliquer cette proposition" }).click();
    const dialog = page.getByRole("dialog", { name: /^Appliquer : / });
    await expect(dialog.getByRole("list", { name: "Ordres à passer" })).toContainText(
      /Vente|Achat/,
    );
    await dialog.getByRole("button", { name: /^Confirmer/ }).click();
    await expect(dialog.getByRole("list", { name: "Résultat des ordres" })).toContainText(
      /Exécuté|En attente|Refusé/,
    );
    expect(consoleProblems).toEqual([]);
  });
});
