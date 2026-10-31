import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

/** Un backtest de 4 stratégies sur 5 ans prend quelques secondes ; la CI a 2 processeurs. */
const BACKTEST_TIMEOUT_MS = 60_000;

/**
 * Stratégies et backtesting sur la plateforme démarrée (ANA-03 à ANA-05, NFR-01) : le formulaire
 * lit la bibliothèque et l'historique de market-engine, le job part dans la file, le worker
 * `market-jobs` le calcule, core-api relaie sa progression, et le résultat se rouvre par son
 * adresse.
 */
test.describe("stratégies sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un client compare quatre stratégies, puis rouvre le résultat", async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "strategies");
    await page.goto("/strategies");

    await expect(page.getByLabel("Début")).not.toHaveValue("");
    await expect(
      page.getByRole("list", { name: "Stratégies choisies" }).getByRole("listitem"),
    ).toHaveCount(4);
    const started = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/v1/market/backtests" &&
        response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Lancer le backtest" }).click();
    expect((await started).status()).toBe(202);

    // Le calcul fini, l'adresse passe au résultat : courbes, « À retenir » et mesures
    await expect(page).toHaveURL(/\?backtest=/, { timeout: BACKTEST_TIMEOUT_MS });
    const curves = page.getByRole("region", { name: "Valeur de chaque stratégie" });
    await expect(
      curves.getByRole("group", { name: "Graphique : valeur de chaque stratégie" }),
    ).toBeVisible();
    await expect(curves.getByText(/finit en tête/)).toBeVisible();
    const metrics = page.getByRole("table", { name: "Mesures de chaque stratégie" });
    // Une ligne par mesure (9), une colonne par stratégie (4)
    await expect(metrics.getByRole("row")).toHaveCount(10);
    await expect(metrics.getByRole("columnheader")).toHaveCount(5);
    await expect(metrics).toContainText("Achat-conservation");

    const accessibility = await analyzeAccessibility(page);
    expect(accessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await page.screenshot({ path: testInfo.outputPath("strategies.png"), fullPage: true });

    // Rouvert depuis son adresse, sans recalcul
    await page.reload();
    await expect(page.getByRole("table", { name: "Mesures de chaque stratégie" })).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });
});
