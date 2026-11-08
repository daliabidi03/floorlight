import { expect, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

/** Le temps d'un entraînement réel, sur la plateforme démarrée, machine chargée comprise. */
const TRAINING_TIMEOUT_MS = 3 * 60_000;

const AGREEMENT = /Vous êtes d'accord avec 1 décision sur 1 jugée/;

/**
 * L'agent de trading sur la plateforme réelle (IA-AGT-01 à 04) : un client l'entraîne, lit ses
 * décisions sur une année jamais vue, en juge une, et le retrouve dans « Mes analyses ».
 */
test.describe("agent de trading sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("de l'entraînement à l'avis sur une décision", async ({ page }) => {
    test.setTimeout(test.info().timeout + TRAINING_TIMEOUT_MS);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "agent");
    await page.goto("/ai-agent");
    await expect(page.getByText("Pas encore d'entraînement")).toBeVisible();

    await page.getByRole("button", { name: "Entraîner", exact: true }).click();
    const journal = page.getByRole("table", { name: "Journal des décisions de l'agent" });
    await expect(journal).toBeVisible({ timeout: TRAINING_TIMEOUT_MS });

    // L'agent face à ses deux références, sur une année qu'il n'a jamais vue
    await expect(page.getByText(/une période qu'il n'a jamais vue/)).toBeVisible();
    await expect(page.getByText(/L'agent fait (mieux|moins bien) que/)).toBeVisible();
    await expect(page.getByRole("note").filter({ hasText: "pas un conseil" })).toBeVisible();

    // La dernière décision s'explique, et SHAP s'additionne jusqu'à la confiance
    await expect(page.getByRole("heading", { name: /^Pourquoi « / })).toBeVisible();
    await expect(page.getByText(/valeur de base/)).toBeVisible();
    await page.getByRole("radio", { name: "Le modèle en général" }).click();
    await expect(page.getByText(/Importance des variables/)).toBeVisible();

    // Une décision se juge, et l'avis reste
    await page.getByRole("radio", { name: "Toutes les séances" }).click();
    await journal
      .getByRole("button", { name: /^D'accord avec la décision/ })
      .first()
      .click();
    await expect(page.getByText(AGREEMENT)).toBeVisible();
    await page.reload();
    await expect(page.getByText(AGREEMENT)).toBeVisible();

    await page.goto("/my-analyses");
    // « Mes analyses » range chaque type dans son onglet (EXT-29, lot 5)
    await page.getByRole("tab", { name: "Agent" }).click();
    await page
      .getByRole("table", { name: "Mes entraînements de l'agent" })
      .getByRole("link", { name: "KO" })
      .click();
    await expect(page).toHaveURL(/\/ai-agent\?run=/);
    await expect(journal).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });

  test("un entraînement sans connexion est refusé par le serveur", async ({ request }) => {
    const refused = await request.post("/api/v1/ai/agent-runs", {
      data: { symbol: "KO", algorithm: "PPO" },
    });

    expect(refused.status()).toBe(401);
  });
});
