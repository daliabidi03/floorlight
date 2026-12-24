import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

async function expectNoViolation(page: Page): Promise<void> {
  const axe = await analyzeAccessibility(page);
  expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
}

/**
 * Le test de niveau (EXT-249) : un nouveau joueur le passe au clavier, « Je ne sais pas » partout,
 * et commence donc au premier niveau. Le calcul des autres départs est vérifié par market-engine.
 */
test.describe("Test de niveau sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un nouveau joueur passe le test et reçoit son niveau de départ", async ({ page }) => {
    test.setTimeout(120_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "test-de-niveau");
    await page.goto("/game-room");
    await page.getByRole("link", { name: "Passer le test de niveau" }).click();
    await page.getByRole("button", { name: "Commencer les 16 questions" }).click();
    await expect(page.getByText("Question 1 sur 16")).toBeVisible();
    await expectNoViolation(page);

    for (let question = 1; question <= 16; question += 1) {
      await expect(page.getByText(`Question ${String(question)} sur 16`)).toBeVisible();
      await page.getByRole("radio", { name: "Je ne sais pas" }).press("Space");
      await page
        .getByRole("button", { name: question === 16 ? "Voir mon niveau" : "Suivante" })
        .press("Enter");
    }

    await expect(
      page.getByRole("heading", { name: "Commencez au niveau 1 : Le marché tranquille" }),
    ).toBeVisible();
    await expect(page.getByText("0 bonne réponse sur 16")).toBeVisible();
    await expectNoViolation(page);
    await page.getByRole("link", { name: "Jouer le niveau 1" }).click();
    await expect(page.getByRole("dialog", { name: /^Briefing/ })).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });
});
