import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** Un instrument par classe d'actifs du sujet (OBJ-02) : action, obligation, matière première, devise. */
const ONE_PER_CLASS = [
  { symbol: "KO", quantity: "5", assetClass: "Actions" },
  { symbol: "UST-2031", quantity: "10", assetClass: "Obligations" },
  { symbol: "GC", quantity: "1", assetClass: "Matières premières" },
  { symbol: "EURUSD", quantity: "1000", assetClass: "Devises" },
];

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
 * Phase 4 sur la plateforme réelle (OBJ-02) : un client négocie les quatre classes d'actifs du
 * sujet dans un même portefeuille, et les retrouve dans ses positions et sa répartition.
 */
test.describe("les quatre classes d'actifs sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un client achète une action, une obligation, une matière première et une devise", async ({
    page,
  }, testInfo) => {
    test.setTimeout(60_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "classes");
    await openFromSidebar(page, "Portefeuilles");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Quatre classes");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Quatre classes" })).toBeVisible();

    const outcomes = [];
    for (const line of ONE_PER_CLASS) {
      outcomes.push(await buy(page, line.symbol, line.quantity));
    }
    test.skip(
      outcomes.some((outcome) => !outcome.includes("Ordre exécuté")),
      "Une place est fermée à cette heure : l'ordre attend l'ouverture (vérifié par trading.spec.ts).",
    );

    await openFromSidebar(page, "Portefeuilles");
    await page.getByRole("link", { name: "Quatre classes" }).click();
    const positions = page.getByRole("table", { name: "Positions ouvertes" });
    const byClass = page.getByRole("list", { name: "Par classe d'actifs" });
    for (const line of ONE_PER_CLASS) {
      await expect(positions).toContainText(line.symbol);
      await expect(byClass).toContainText(line.assetClass);
    }
    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(results.violations).toEqual([]);
    // La capture montre la répartition seule : les notifications sont fermées une à une
    const closeButtons = page.getByRole("button", { name: "Fermer la notification" });
    for (let remaining = await closeButtons.count(); remaining > 0; remaining -= 1) {
      await closeButtons.first().click();
      await expect(closeButtons).toHaveCount(remaining - 1);
    }
    await page
      .getByRole("region", { name: "Répartition" })
      .screenshot({ path: testInfo.outputPath("quatre-classes.png") });

    expect(consoleProblems).toEqual([]);
  });
});
