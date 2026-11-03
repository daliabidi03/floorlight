import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, openAdminSession, signIn } from "./session";

/**
 * Stratégies avancées de l'Académie (FOR-04) : depuis l'Académie, un élève ouvre le laboratoire
 * des options ; le moteur de marché valorise un call couvert sur Coca-Cola au prix de
 * Black-Scholes, avec le cours, la volatilité et le taux du moment. L'élève passe au straddle, puis
 * choisit sa propre volatilité. Dans l'onglet « Couverture », il couvre du pétrole WTI par du
 * Brent : ratio estimé sur une moitié de l'année, vérifié sur l'autre.
 */
test.describe("Stratégies avancées", () => {
  test.beforeEach(async ({ page }) => {
    if (isAgainstRunningStack) {
      await signIn(page, "trader@floorlight.test");
    } else {
      await openAdminSession(page);
    }
  });

  test("un élève compose un call couvert puis un straddle, et voit leur gain ou leur perte", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await page.goto("/academy");
    await page.getByRole("main").getByRole("link", { name: "Stratégies avancées" }).click();

    await expect(page).toHaveURL(/\/academy\/advanced-strategies$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Stratégies avancées" }),
    ).toBeVisible();
    await expect(page.getByText(/^Vous payez \d/)).toBeVisible();
    const legs = page.getByRole("table", {
      name: "Prime et sensibilités de chaque jambe, puis de la position",
    });
    await expect(legs).toContainText("Action achetée");
    await expect(legs).toContainText(/Call vendu, prix d'exercice .+,\d{2}.USD/);
    await expect(
      page.getByText(/Call couvert : à l'échéance, elle gagne si le cours finit au-dessus de/),
    ).toBeVisible();
    await expect(
      page.getByRole("group", {
        name: "Graphique : gain ou perte de la position selon le cours de l'action",
      }),
    ).toBeVisible();

    await page.getByRole("combobox", { name: /Stratégie/ }).selectOption("STRADDLE");
    await expect(
      page.getByText(
        /Straddle : à l'échéance, elle gagne si le cours finit au-dessous de .+ ou au-dessus de/,
      ),
    ).toBeVisible();

    await page.getByRole("checkbox", { name: "Choisir ma volatilité" }).check();
    await expect(page.getByRole("slider", { name: "Volatilité annuelle" })).toBeVisible();
    if (isAgainstRunningStack) {
      await expect(page.getByText(/par an, choisie par vous/)).toBeVisible();
    }

    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("strategies-avancees.png"), fullPage: true });
    if (isAgainstRunningStack) {
      expect(consoleProblems).toEqual([]);
    }
  });

  test("un élève couvre du pétrole WTI par du Brent et voit la couverture vérifiée", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await page.goto("/academy/advanced-strategies");
    await page.getByRole("tab", { name: "Couverture" }).click();

    await expect(page).toHaveURL(/onglet=couverture/);
    await expect(page.getByText(/^Vendre \d+ BZ$/)).toBeVisible();
    await expect(
      page.getByText(/que l'estimation n'avait pas vue, la couverture a retiré \d+/),
    ).toBeVisible();
    await expect(
      page.getByRole("group", {
        name: "Graphique : valeur de la position seule et couverte",
      }),
    ).toBeVisible();
    await expect(page.getByText(/Historique synthétique/)).toHaveCount(0);

    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("couverture.png"), fullPage: true });
    if (isAgainstRunningStack) {
      expect(consoleProblems).toEqual([]);
    }
  });
});
