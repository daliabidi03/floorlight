import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectNoAccessibilityViolation(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations).toEqual([]);
}

/**
 * Tranche C4 de la Phase 4 sur la plateforme réelle (RSK-03) : un client achète Coca-Cola avec un
 * take-profit, ajoute un stop suiveur à sa position, puis retire la protection. Les seuils sont
 * choisis loin du cours : le déclenchement automatique, lui, est prouvé par les tests
 * d'intégration (ProtectionsIntegrationTest), où le cours est maîtrisé.
 */
test.describe("protections sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un client protège sa position : take-profit à l'achat, stop suiveur, retrait", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "protections");
    await page.goto("/portfolios");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Protégé");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Protégé" })).toBeVisible();
    const portfolioUrl = page.url();

    // Achat avec take-profit, loin au-dessus du cours
    await page.goto("/trade?symbol=KO");
    await page.getByLabel("Quantité", { exact: true }).fill("3");
    await page.getByLabel("Take-profit (USD)", { exact: true }).fill("9999");
    await expect(page.getByRole("region", { name: "Coût estimé" })).toContainText(
      /Prix estimé|L'ordre attendrait/,
    );
    await expectNoAccessibilityViolation(page);
    await page.getByRole("button", { name: "Acheter 3 KO" }).click();
    const toast = page
      .getByRole("status")
      .filter({ hasText: /Ordre exécuté|Ordre en attente/ })
      .last();
    await expect(toast).toBeVisible();
    test.skip(
      !((await toast.textContent()) ?? "").includes("Ordre exécuté"),
      "Place fermée à cette heure : l'achat attend l'ouverture (vérifié par trading.spec.ts).",
    );

    // La protection est active sur la position ; on lui ajoute un stop suiveur
    await page.goto(portfolioUrl);
    const open = page.getByRole("table", { name: "Positions ouvertes" });
    await expect(open).toContainText(/Objectif 9\s999,00/);
    await open.getByRole("button", { name: "Modifier la protection de KO" }).click();
    const dialog = page.getByRole("dialog", { name: "Protéger la position KO" });
    await dialog.getByLabel("Stop suiveur (%)", { exact: true }).fill("5");
    await dialog.getByRole("button", { name: "Enregistrer" }).click();
    await expect(open).toContainText(/Suiveur 5,0\s%\s\(seuil [\d\s]+,\d{2}\)/);
    await expectNoAccessibilityViolation(page);
    await page.screenshot({ path: testInfo.outputPath("protection.png"), fullPage: true });

    // Retrait : la position reste ouverte, sans protection
    await open.getByRole("button", { name: "Modifier la protection de KO" }).click();
    await page
      .getByRole("dialog", { name: "Protéger la position KO" })
      .getByRole("button", { name: "Retirer la protection" })
      .click();
    await expect(open).toContainText("Aucune");
    expect(consoleProblems).toEqual([]);

    // Cas d'erreur : un stop-loss au-dessus du cours vendrait tout de suite, il est refusé
    await open.getByRole("button", { name: "Protéger la position KO" }).click();
    const refused = page.getByRole("dialog", { name: "Protéger la position KO" });
    await refused.getByLabel("Stop-loss (USD)", { exact: true }).fill("9999");
    await refused.getByRole("button", { name: "Enregistrer" }).click();
    await expect(
      refused.getByText(/Le stop-loss doit être positif et sous le dernier cours/),
    ).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("protection-refusee.png") });
    expect(consoleProblems).toEqual([
      "error : Failed to load resource: the server responded with a status of 422 ()",
    ]);
  });
});
