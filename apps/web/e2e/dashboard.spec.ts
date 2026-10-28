import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import {
  ADMIN_ACCOUNT,
  collectConsoleProblems,
  isAgainstRunningStack,
  signIn,
  signInAsNewClient,
} from "./session";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectNoAccessibilityViolation(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations).toEqual([]);
}

/** Les titres des widgets, dans l'ordre affiché. */
async function widgetTitles(page: Page): Promise<string[]> {
  return page
    .getByRole("list", { name: "Widgets du tableau de bord" })
    .getByRole("heading", { level: 2 })
    .allTextContents();
}

/**
 * Tranche C7c de la Phase 4 sur la plateforme réelle (UI-02) : un trader part de la disposition de
 * son rôle, la change au clavier et à la souris, la retrouve après rechargement, puis revient au
 * défaut ; l'administrateur a une autre disposition par défaut.
 */
test.describe("tableau de bord sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un trader personnalise son tableau de bord, gardé après rechargement", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "tableau");
    await page.goto("/portfolios");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Tableau");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Tableau" })).toBeVisible();

    // Disposition par défaut du rôle trader
    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Tableau de bord" })
      .click();
    await expect
      .poll(() => widgetTitles(page))
      .toEqual([
        "Mon portefeuille",
        "Performance",
        "Alertes de risque",
        "Dernières transactions",
        "Actualités",
      ]);

    // Au clavier : retirer les actualités, monter les alertes
    await page.getByRole("button", { name: "Personnaliser" }).click();
    await page.getByRole("button", { name: "Retirer « Actualités »" }).click();
    await page.getByRole("button", { name: "Monter « Alertes de risque »" }).click();
    await expect
      .poll(() => widgetTitles(page))
      .toEqual(["Mon portefeuille", "Alertes de risque", "Performance", "Dernières transactions"]);
    // À la souris : glisser « Alertes de risque » sur le premier widget. Le glisser émulé par
    // Playwright ne fait pas défiler la page pendant le geste : écran assez haut pour les deux.
    await page.setViewportSize({ width: 1280, height: 2000 });
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    const frames = page.getByRole("list", { name: "Widgets du tableau de bord" }).locator("> li");
    await frames
      .nth(1)
      .locator("[data-drag-handle]")
      .dragTo(frames.nth(0), { targetPosition: { x: 40, y: 30 } });
    await expect
      .poll(() => widgetTitles(page))
      .toEqual(["Alertes de risque", "Mon portefeuille", "Performance", "Dernières transactions"]);
    await expectNoAccessibilityViolation(page);
    await page.screenshot({
      path: testInfo.outputPath("tableau-personnalise.png"),
      fullPage: true,
    });

    // Gardé par le serveur : la même disposition après rechargement
    await page.reload();
    await expect
      .poll(() => widgetTitles(page))
      .toEqual(["Alertes de risque", "Mon portefeuille", "Performance", "Dernières transactions"]);
    await page.getByRole("button", { name: "Personnaliser" }).click();
    await page.getByRole("button", { name: "Revenir à la disposition par défaut" }).click();
    await expect
      .poll(() => widgetTitles(page))
      .toEqual([
        "Mon portefeuille",
        "Performance",
        "Alertes de risque",
        "Dernières transactions",
        "Actualités",
      ]);

    expect(consoleProblems).toEqual([]);
  });

  test("l'administrateur commence par l'état des services", ADMIN_ACCOUNT, async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");

    await page.goto("/dashboard");

    await expect.poll(async () => (await widgetTitles(page))[0]).toBe("État des services");
    await expect(page.getByRole("list", { name: "Services" })).toContainText("core-api");
    expect(consoleProblems).toEqual([]);
  });
});
