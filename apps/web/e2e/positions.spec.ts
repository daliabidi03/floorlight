import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectNoAccessibilityViolation(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations).toEqual([]);
}

/** Passe un ordre au marché depuis l'écran Trader et rend le titre du message affiché. */
async function marketOrder(
  page: Page,
  side: "Acheter" | "Vendre",
  symbol: string,
  quantity: string,
) {
  await page.goto(`/trade?symbol=${symbol}`);
  if (side === "Vendre") {
    await page.getByRole("radio", { name: "Vendre" }).click();
  }
  await page.getByLabel("Quantité", { exact: true }).fill(quantity);
  await expect(page.getByRole("region", { name: "Coût estimé" })).toContainText(
    /Prix estimé|L'ordre attendrait/,
  );
  await page.getByRole("button", { name: `${side} ${quantity} ${symbol}` }).click();
  const toast = page
    .getByRole("status")
    .filter({ hasText: /Ordre exécuté|Ordre en attente/ })
    .last();
  await expect(toast).toBeVisible();
  return (await toast.textContent()) ?? "";
}

/**
 * Tranche C3 de la Phase 4 sur la plateforme réelle (UI-03, UI-04, TRD-03) : un client neuf achète
 * des euros contre dollars, achète puis revend Coca-Cola ; son portefeuille montre la position
 * ouverte au dernier cours, la position fermée avec son résultat, et la répartition.
 */
test.describe("positions et répartition sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un client voit ses positions ouvertes et fermées et la répartition de son portefeuille", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "positions");
    await page.goto("/portfolios");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Positions");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Positions" })).toBeVisible();
    const portfolioUrl = page.url();

    const euros = await marketOrder(page, "Acheter", "EURUSD", "1000");
    const bought = await marketOrder(page, "Acheter", "KO", "2");
    // Le parcours a besoin des deux places ouvertes : la CI les ouvre toujours (MARKET_SESSION_HOURS)
    test.skip(
      !euros.includes("Ordre exécuté") || !bought.includes("Ordre exécuté"),
      "Place fermée à cette heure : les ordres attendent l'ouverture (vérifié par trading.spec.ts).",
    );
    await marketOrder(page, "Vendre", "KO", "2");

    await page.goto(portfolioUrl);
    const open = page.getByRole("table", { name: "Positions ouvertes" });
    await expect(open).toContainText("EURUSD");
    await expect(open).toContainText(/[+-−]?[\d\s,]+ USD/);
    await expect(page.getByRole("tab", { name: "Ouvertes (1)" })).toBeVisible();
    const byClass = page.getByRole("list", { name: "Par classe d'actifs" });
    await expect(byClass).toContainText("Liquidités");
    await expect(byClass).toContainText("Devises");
    // Acheter EUR/USD, c'est détenir des euros : la position compte dans l'euro
    const byCurrency = page.getByRole("list", { name: "Par devise" });
    await expect(byCurrency).toContainText("Dollar américain (USD)");
    await expect(byCurrency).toContainText("Euro (EUR)");
    await expectNoAccessibilityViolation(page);
    await page.screenshot({ path: testInfo.outputPath("positions-ouvertes.png"), fullPage: true });

    await page.getByRole("tab", { name: "Fermées (1)" }).click();
    const closed = page.getByRole("table", { name: "Positions fermées" });
    await expect(closed).toContainText("KO");
    await expect(closed).toContainText("Vente");
    await expectNoAccessibilityViolation(page);
    await page.screenshot({ path: testInfo.outputPath("positions-fermees.png"), fullPage: true });

    expect(consoleProblems).toEqual([]);
  });
});
