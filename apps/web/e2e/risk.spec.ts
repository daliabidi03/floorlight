import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectNoAccessibilityViolation(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations).toEqual([]);
}

/** Achat au marché depuis l'écran Trader ; rend le titre du message affiché. */
async function buy(page: Page, symbol: string, quantity: string): Promise<string> {
  await page.goto(`/trade?symbol=${symbol}`);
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
 * Tranche C5 de la Phase 4 sur la plateforme réelle (RSK-02, UI-08) : un client neuf voit d'abord
 * un portefeuille sans risque (que des liquidités), puis, après deux achats, la VaR par les trois
 * méthodes, la volatilité, le drawdown, l'exposition, le risque de chaque position et leurs
 * corrélations, calculés par market-engine sur l'historique.
 */
test.describe("risque du portefeuille sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un client voit les indicateurs de risque de son portefeuille", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "risque");
    await page.goto("/portfolios");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Risque");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Risque" })).toBeVisible();
    const portfolioUrl = page.url();

    // Cas vide : que des liquidités, rien à évaluer
    const card = page.getByRole("region", { name: "Risque et performance" });
    await expect(card).toContainText("Aucune position à évaluer");

    const euros = await buy(page, "EURUSD", "1000");
    const cola = await buy(page, "KO", "5");
    // Le parcours a besoin des deux places ouvertes : la CI les ouvre toujours (MARKET_SESSION_HOURS)
    test.skip(
      !euros.includes("Ordre exécuté") || !cola.includes("Ordre exécuté"),
      "Place fermée à cette heure : les ordres attendent l'ouverture (vérifié par trading.spec.ts).",
    );

    await page.goto(portfolioUrl);
    const essentials = card.getByRole("region", { name: "Indicateurs de risque essentiels" });
    await expect(essentials).toContainText(/VaR 95\s%\sà 1 jour \(historique\)/);
    await expect(essentials).toContainText(/[\d\s,]+\sUSD/);
    await expect(essentials).toContainText("Volatilité annualisée");
    await expect(card.getByRole("table", { name: /par méthode/ }).getByRole("row")).toHaveCount(4);
    await expect(card).toContainText("Indice de référence : S&P 500 (SPX)");
    const positions = page.getByRole("table", { name: "Risque de chaque position" });
    await expect(positions).toContainText("EURUSD");
    await expect(positions).toContainText("KO");
    // Diversification (RSK-03) : deux positions, deux classes d'actifs, score sur 100 et conseils
    const diversification = card.getByRole("region", { name: "Diversification" });
    await expect(diversification).toContainText(
      /(Diversification faible|Diversification moyenne|Bonne diversification) · \d+ sur 100/,
    );
    await expect(diversification).toContainText("2 sur 4");
    await expect(
      page.getByRole("table", { name: "Corrélations des rendements journaliers" }),
    ).toBeVisible();
    // Performance (UI-05) : courbe et rendements calculés depuis le journal, face au S&P 500
    const performance = page.getByRole("region", { name: "Performance", exact: true });
    const returns = performance.getByRole("table", {
      name: "Rendement du portefeuille et de l'indice par période",
    });
    await expect(returns).toContainText("Depuis le début");
    await expect(returns).toContainText(/[+-]?\d+,\d\s%/);
    await expect(performance).toContainText("P&L latent");
    // Portefeuille ouvert aujourd'hui : un seul jour, la courbe attend le deuxième
    await expect(performance).toContainText("Une seule journée pour l'instant");
    await expect(performance).toContainText("pour le S&P 500");
    await expectNoAccessibilityViolation(page);
    await performance.screenshot({ path: testInfo.outputPath("performance.png") });
    await card.screenshot({ path: testInfo.outputPath("risque.png") });
    await diversification.screenshot({ path: testInfo.outputPath("diversification.png") });
    await page
      .getByRole("region", { name: "Risque de chaque position" })
      .screenshot({ path: testInfo.outputPath("risque-positions.png") });

    expect(consoleProblems).toEqual([]);
  });

  test("après chaque ordre, le portefeuille montre son effet sur le risque, sans recharger", async ({
    page,
    context,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "effet");
    await page.goto("/portfolios");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Effet");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Effet" })).toBeVisible();

    // Cas vide : aucun ordre exécuté
    const effects = page.getByRole("region", { name: "Effet de vos derniers ordres" });
    await expect(effects).toContainText("Aucun ordre exécuté");

    // L'ordre part d'un autre onglet : celui du portefeuille reste ouvert, sans recharger
    const tradingTab = await context.newPage();
    const tradingProblems = collectConsoleProblems(tradingTab);
    const cola = await buy(tradingTab, "KO", "5");
    test.skip(
      !cola.includes("Ordre exécuté"),
      "Place fermée à cette heure : l'ordre attend l'ouverture (vérifié par trading.spec.ts).",
    );

    // La mesure arrive par WebSocket (/user/queue/risk), juste après l'exécution (RSK-04)
    const table = effects.getByRole("table", {
      name: "Effet des dernières exécutions sur le risque",
    });
    await expect(table).toContainText("Achat de 5 KO", { timeout: 15_000 });
    await expect(table).toContainText(/0,0\s%\s→\s\d+,\d\s%/);
    await expect(effects).toContainText("À retenir : votre dernier ordre (achat de 5 KO)");
    await expectNoAccessibilityViolation(page);
    await effects.screenshot({ path: testInfo.outputPath("effet-ordres.png") });

    expect(consoleProblems).toEqual([]);
    expect(tradingProblems).toEqual([]);
  });
});
