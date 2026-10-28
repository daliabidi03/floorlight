import { readFile } from "node:fs/promises";

import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectNoAccessibilityViolation(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations).toEqual([]);
}

/** Ouvre une page de la barre latérale, sans recharger l'application. */
async function openFromSidebar(page: Page, name: string) {
  await page
    .getByRole("navigation", { name: "Navigation principale" })
    .getByRole("link", { name })
    .click();
}

/** Achat au marché depuis l'écran Trader ; rend le titre du message affiché. */
async function buy(page: Page, symbol: string, quantity: string): Promise<string> {
  await openFromSidebar(page, "Trader");
  await page.getByLabel("Instrument", { exact: true }).selectOption(symbol);
  await page.getByLabel("Quantité", { exact: true }).fill(quantity);
  await expect(page.getByRole("region", { name: "Coût estimé" })).toContainText(
    /Prix estimé|L'ordre attendrait/,
  );
  await page.getByRole("button", { name: `Acheter ${quantity} ${symbol}` }).click();
  const toast = page
    .getByRole("status")
    .filter({ hasText: /Ordre exécuté|Ordre en attente/ })
    .last();
  await expect(toast).toBeVisible();
  return (await toast.textContent()) ?? "";
}

/**
 * Tranche C7a de la Phase 4 sur la plateforme réelle (TRD-05) : un client neuf voit un historique
 * vide, achète deux instruments, puis filtre, trie et exporte son historique en CSV.
 */
test.describe("historique des transactions sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un client filtre, trie et exporte son historique", async ({ page }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "historique");
    await openFromSidebar(page, "Historique");
    await expect(page.getByText("Aucune transaction pour l'instant")).toBeVisible();

    await openFromSidebar(page, "Portefeuilles");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Historique");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Historique" })).toBeVisible();

    const cola = await buy(page, "KO", "5");
    const euros = await buy(page, "EURUSD", "1000");
    test.skip(
      !cola.includes("Ordre exécuté") || !euros.includes("Ordre exécuté"),
      "Place fermée à cette heure : les ordres attendent l'ouverture (vérifié par trading.spec.ts).",
    );

    await openFromSidebar(page, "Historique");
    const table = page.getByRole("table", { name: "Historique des transactions" });
    await expect(table.getByRole("row")).toHaveCount(3);
    await expect(page.getByText("2 transactions", { exact: true })).toBeVisible();

    // Filtre par instrument : une seule ligne, et le filtre reste dans l'adresse
    await page.getByLabel("Instrument").fill("ko");
    await page.getByRole("button", { name: "Filtrer" }).click();
    await expect(table.getByRole("row")).toHaveCount(2);
    await expect(table).toContainText("KO");
    await expect(page).toHaveURL(/symbol=KO/);
    await page.reload();
    await expect(table.getByRole("row")).toHaveCount(2);

    // Tri par montant
    await page.getByRole("button", { name: "Effacer les filtres" }).first().click();
    await expect(table.getByRole("row")).toHaveCount(3);
    await page.getByRole("button", { name: "Montant" }).click();
    await expect(page.getByRole("columnheader", { name: /Montant/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );

    // Export CSV : le fichier téléchargé contient les deux transactions
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Exporter en CSV" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("historique-des-transactions.csv");
    const csv = await readFile(await file.path(), "utf-8");
    expect(csv).toContain("Historique;KO;Achat;Au marché;Passé par vous;5;");
    expect(csv).toContain("Historique;EURUSD;Achat;Au marché;Passé par vous;1000;");

    await expectNoAccessibilityViolation(page);
    await page.getByRole("region", { name: "Transactions" }).screenshot({
      path: testInfo.outputPath("historique.png"),
    });
    expect(consoleProblems).toEqual([]);
  });
});
