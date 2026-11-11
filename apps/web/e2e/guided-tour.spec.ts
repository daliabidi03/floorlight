import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

/**
 * La visite guidée et l'assistant sur la plateforme démarrée (EXT-09, EXT-13) : la visite est
 * proposée une fois, se suit au clavier, se quitte et se reprend à la même étape.
 */
test.describe("visite guidée sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("la première connexion propose la visite, qui se quitte et se reprend", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "visite");
    await page.goto("/dashboard");

    await page.getByRole("button", { name: "Commencer la visite" }).click();
    const tour = page.getByRole("region", { name: "Visite guidée" });
    await expect(tour).toContainText("Votre tableau de bord");
    await expect(tour.getByRole("heading", { name: "Votre tableau de bord" })).toBeFocused();

    await tour.getByRole("button", { name: "Suivant" }).click();
    await expect(page).toHaveURL(/\/markets$/);
    await expect(tour.getByRole("heading", { name: "Les marchés" })).toBeFocused();
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);

    await page.keyboard.press("Escape");
    await expect(tour).toBeHidden();

    await page.reload();
    await page.getByRole("button", { name: /^Mon compte/ }).click();
    await page.getByRole("button", { name: "Reprendre la visite" }).click();
    await expect(tour.getByRole("heading", { name: "Les marchés" })).toBeVisible();
    await tour.getByRole("button", { name: "Quitter" }).click();

    await page.goto("/dashboard");
    await expect(page.getByRole("button", { name: "Commencer la visite" })).toBeHidden();
    expect(consoleProblems).toEqual([]);
  });

  test("l'assistant répond avec le glossaire, et dit ce qu'il ne sait pas", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "assistant");
    await page.goto("/academy");

    const question = page.getByLabel("Votre question");
    await question.fill("C'est quoi un stop-loss ?");
    await page.getByRole("button", { name: "Demander", exact: true }).click();
    await expect(page.getByText(/Exemple :/)).toBeVisible();

    await question.fill("Quelle est la capitale de la France ?");
    await page.getByRole("button", { name: "Demander", exact: true }).click();
    await expect(page.getByText("Ce mot n'est pas dans le glossaire")).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });
});
