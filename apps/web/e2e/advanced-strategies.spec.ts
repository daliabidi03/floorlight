import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import {
  collectConsoleProblems,
  isAgainstRunningStack,
  openAdminSession,
  signIn,
  signInAsNewClient,
} from "./session";

/** Un backtest de paires de deux ans se calcule en quelques secondes ; marge pour la CI. */
const PAIRS_TIMEOUT_MS = 60_000;

/**
 * Stratégies avancées de l'Académie (FOR-04) : depuis l'Académie, un élève ouvre le laboratoire
 * des options ; le moteur de marché valorise un call couvert sur Coca-Cola au prix de
 * Black-Scholes, avec le cours, la volatilité et le taux du moment. L'élève passe au straddle, puis
 * choisit sa propre volatilité. Dans l'onglet « Couverture », il couvre du pétrole WTI par du
 * Brent : ratio estimé sur une moitié de l'année, vérifié sur l'autre. Dans « Trading de paires »,
 * un nouveau client teste l'or contre l'argent (calcul long suivi en direct), puis le retrouve dans
 * « Mes analyses ».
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
      // Les données du modèle sont dans un volet replié (EXT-245)
      await page.getByText("Données du modèle", { exact: true }).click();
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
    await expect(page.getByText(/Sur la vérification \(du .+ au .+\)/)).toBeVisible();
    await expect(
      page.getByRole("group", {
        name: "Graphique : valeur de la position seule et couverte",
      }),
    ).toBeVisible();
    // Historiques réels (poste où `task data:download` a tourné) : la couverture retire du risque.
    // Historiques synthétiques (CI : données de Yahoo non redistribuables), tirés pour chaque
    // instrument indépendamment des autres : l'écran le dit avant tout chiffre.
    const synthetic = page.getByText("Historique synthétique : aucune corrélation à apprendre");
    if ((await synthetic.count()) > 0) {
      await expect(page.getByText(/^(Vendre|Acheter) \d+ BZ$|^Rien à vendre$/)).toBeVisible();
    } else {
      await expect(page.getByText(/^Vendre \d+ BZ$/)).toBeVisible();
      await expect(
        page.getByText(/que l'estimation n'avait pas vue, la couverture a retiré \d+/),
      ).toBeVisible();
    }

    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("couverture.png"), fullPage: true });
    if (isAgainstRunningStack) {
      expect(consoleProblems).toEqual([]);
    }
  });
});

test.describe("trading de paires sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un client teste l'or contre l'argent, suit le calcul et le retrouve dans Mes analyses", async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "paires");
    await page.goto("/academy/advanced-strategies?onglet=paires");

    await expect(page.getByText("Aucun backtest de paires affiché")).toBeVisible();
    const started = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/v1/market/pairs-backtests" &&
        response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Lancer le backtest" }).click();
    expect((await started).status()).toBe(202);

    // Historiques réels : l'or et l'argent forment une paire. Historiques synthétiques (CI), tirés
    // indépendamment : la pente peut sortir négative, et le calcul échoue en le disant.
    const refusal = /ce n'est pas une paire à trader/;
    await expect(
      page.getByText(/que l'achat-conservation de Or et de Argent/).or(page.getByText(refusal)),
    ).toBeVisible({ timeout: PAIRS_TIMEOUT_MS });
    if (!page.url().includes("resultat=")) {
      await expect(page.getByText(refusal)).toBeVisible();
      await page.goto("/my-analyses");
      await expect(page.getByText("Aucun backtest de paires")).toBeVisible();
      expect(consoleProblems).toEqual([]);
      return;
    }
    await expect(
      page.getByRole("table", { name: "Mesures de la paire et de l'achat-conservation" }),
    ).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Graphique : écart réduit de la paire et ses seuils" }),
    ).toBeVisible();
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("trading-de-paires.png"), fullPage: true });

    await page.goto("/my-analyses");
    // « Mes analyses » range chaque type dans son onglet (EXT-29, lot 5)
    await page.getByRole("tab", { name: "Paires" }).click();
    const saved = page.getByRole("table", { name: "Mes backtests de paires" });
    await expect(saved.getByRole("row")).toHaveCount(2);
    await saved.getByRole("link", { name: /Rouvrir/ }).click();
    await expect(page).toHaveURL(/onglet=paires&resultat=/);
    await expect(page.getByText(/que l'achat-conservation de Or et de Argent/)).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });
});
