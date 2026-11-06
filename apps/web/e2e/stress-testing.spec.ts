import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

const ANALYST_EMAIL = "analyste@floorlight.test";

/**
 * Stress testing sur la plateforme réelle (ST-00) : un analyste lit le panel de banques, et chaque
 * chiffre mène à son tableau dans le rapport de la BCT.
 */
test.describe("stress testing sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("du panel à la page du rapport de la BCT", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, ANALYST_EMAIL);
    await page.goto("/stress-testing");

    const islamic = page.getByRole("table", { name: "Banques islamiques du panel" });
    await expect(islamic).toContainText("Banques islamiques tunisiennes (3)");
    await expect(islamic).toContainText("Non performants");
    await expect(
      page.getByRole("table", { name: "Banques conventionnelles du panel" }),
    ).toContainText("Créances classées");

    await islamic.getByRole("button", { name: "Banques islamiques tunisiennes (3)" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Fonds propres");
    await dialog.getByRole("button", { name: "Ce que publie la BCT" }).click();
    await expect(dialog).toContainText("Tableau");
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    expect(consoleProblems).toEqual([]);
  });

  test("d'un scénario à la perte de solvabilité de chaque type de banque", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, ANALYST_EMAIL);
    await page.goto("/stress-testing");

    await page.getByLabel("Scénario").selectOption("SIMULTANEOUS");
    await page.getByRole("button", { name: "Lancer le stress test" }).click();

    const result = page.getByRole("table", {
      name: "Avant et après le scénario : Banques islamiques tunisiennes (3)",
    });
    await expect(result).toBeVisible({ timeout: 30_000 });
    await expect(result).toContainText("Ratio de solvabilité");
    await expect(result).toContainText("Financements non performants");
    await expect(page.getByText(/dépôts participatifs absorbent/)).toBeVisible();
    await expect(
      page.getByRole("table", {
        name: "Avant et après le scénario : Banques conventionnelles tunisiennes (19)",
      }),
    ).toContainText("Créances classées");
    expect(consoleProblems).toEqual([]);
  });

  test("le panel n'est pas public", async ({ request }) => {
    expect((await request.get("/api/v1/risk-lab/banks")).status()).toBe(401);
  });
});
