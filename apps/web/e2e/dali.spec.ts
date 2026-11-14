import { expect, type Locator, type Page, test } from "@playwright/test";

import { isAgainstRunningStack, signInAsNewClient } from "./session";

/** Pose une question à Dali et attend sa réponse (le dernier échange de la conversation). */
async function ask(page: Page, panel: Locator, question: string): Promise<Locator> {
  const answered = page.waitForResponse(
    (response) => response.url().endsWith("/api/v1/dali/questions") && response.ok(),
  );
  await panel.getByLabel("Votre question à Dali").fill(question);
  await panel.getByRole("button", { name: "Demander" }).click();
  await answered;
  // Un échange est un élément direct de la conversation ; « Voir aussi » est une liste dans la réponse
  return panel
    .getByRole("list", { name: "La conversation avec Dali" })
    .locator(":scope > li")
    .last();
}

/**
 * Dali sur la vraie plateforme (EXT-103) : une question en derja, « cette page », une suite de la
 * conversation, et le refus de conseiller. La qualité mesurée sur 146 questions est vérifiée par
 * DaliEvaluationIntegrationTest ; ce parcours prouve que l'écran la rend.
 */
test.describe("Dali comprend la question, la page et la conversation", () => {
  test.skip(!isAgainstRunningStack, "Plateforme démarrée seulement : task test:e2e:stack.");

  test("derja, page ouverte, suite, conseil refusé", async ({ page }) => {
    await signInAsNewClient(page, "dali");
    await page.goto("/markets");
    await page.getByRole("button", { name: "Demander à Dali" }).click();
    const panel = page.getByRole("dialog", { name: "Dali, l'assistant du site" });

    const derja = await ask(page, panel, "chnowa el spread");
    await expect(derja.locator("p[lang='aeb-Latn']")).toBeVisible();
    await expect(derja.getByText(/Lire le passage : Fourchette/)).toBeVisible();

    const aboutPage = await ask(page, panel, "à quoi sert cette page ?");
    await expect(aboutPage.getByText(/Source : La page Les marchés/)).toBeVisible();

    const followUp = await ask(page, panel, "C'est quoi une option d'achat ?");
    await expect(followUp.getByText(/Lire le passage : Option d'achat/)).toBeVisible();
    const put = await ask(page, panel, "et le put ?");
    await expect(put.getByText(/Lire le passage : Option de vente/)).toBeVisible();

    const advice = await ask(page, panel, "nechri wala le KO");
    await expect(advice.getByText(/nasi7a/)).toBeVisible();
  });
});
