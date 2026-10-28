import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectNoAccessibilityViolation(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations).toEqual([]);
}

/** Ouvre l'écran Trader depuis la navigation et prépare un achat de Coca-Cola. */
async function prepareCocaColaPurchase(page: Page, quantity: string) {
  await page
    .getByRole("navigation", { name: "Navigation principale" })
    .getByRole("link", { name: "Trader" })
    .click();
  await page.getByLabel("Instrument", { exact: true }).selectOption("KO");
  await page.getByLabel("Quantité", { exact: true }).fill(quantity);
}

/**
 * Tranche C6a de la Phase 4 sur la plateforme réelle (RSK-01, RSK-03) : 700 Coca-Cola (autour de
 * 45 000 USD sur 100 000) dépassent la limite de la plateforme, 40 % par instrument : le feu est
 * rouge et l'envoi bloqué. Le client relève sa limite pour Coca-Cola à 80 % : l'ordre est permis.
 */
test.describe("limites de risque sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un ordre trop concentré est bloqué, puis permis quand le client relève sa limite", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "limites");
    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Portefeuilles" })
      .click();
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Concentration");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Concentration" })).toBeVisible();

    await prepareCocaColaPurchase(page, "700");
    const light = page.getByRole("region", { name: "Feu de risque" });
    await expect(light).toContainText("Feu rouge");
    await expect(light).toContainText("Ordre bloqué par une limite de risque");
    await expect(light).toContainText(/Bloqué : KO : 0,0\s%\s→/);
    await expect(page.getByRole("button", { name: "Acheter 700 KO" })).toBeDisabled();
    await expectNoAccessibilityViolation(page);
    await light.screenshot({ path: testInfo.outputPath("feu-rouge.png") });

    // Le client relève sa limite pour Coca-Cola, depuis la page de son portefeuille
    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Portefeuilles" })
      .click();
    await page.getByRole("link", { name: "Concentration" }).click();
    await page.getByRole("button", { name: "Modifier les limites" }).click();
    const editing = page.getByRole("dialog", { name: "Limites de risque" });
    await editing.getByRole("button", { name: "Ajouter une exception" }).click();
    await editing.getByLabel("Exception 1 : symbole (KO…)").fill("KO");
    await editing.getByLabel("Exception 1 : seuil en %").fill("80");
    await editing.getByRole("button", { name: "Enregistrer" }).click();
    const limits = page.getByRole("table", { name: "Limites de risque du portefeuille" });
    await expect(limits).toContainText("Votre règle");
    await expect(limits).toContainText(/KO80\s%Bloquante/);
    await expectNoAccessibilityViolation(page);
    await page
      .getByRole("region", { name: "Limites de risque" })
      .screenshot({ path: testInfo.outputPath("limites.png") });

    await prepareCocaColaPurchase(page, "700");
    await expect(light).not.toContainText("Ordre bloqué");
    await expect(light).toContainText(/Feu (orange|vert)/);
    await expect(page.getByRole("button", { name: "Acheter 700 KO" })).toBeEnabled();
    await light.screenshot({ path: testInfo.outputPath("feu-orange.png") });

    expect(consoleProblems).toEqual([]);
  });

  test("une limite abaissée sous le poids d'une position ouvre une alerte, que le client marque comme lue", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "alertes");
    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Portefeuilles" })
      .click();
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Alertes");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Alertes" })).toBeVisible();

    // Cas vide : aucune limite dépassée
    const alertsCard = page.getByRole("region", { name: "Alertes de risque" });
    await expect(alertsCard).toContainText("Aucune alerte");

    await prepareCocaColaPurchase(page, "5");
    await page.getByRole("button", { name: "Acheter 5 KO" }).click();
    const outcome = page
      .getByRole("status")
      .filter({ hasText: /Ordre exécuté|Ordre en attente/ })
      .last();
    await expect(outcome).toBeVisible();
    test.skip(
      !((await outcome.textContent()) ?? "").includes("Ordre exécuté"),
      "Place fermée à cette heure : l'ordre attend l'ouverture (vérifié par trading.spec.ts).",
    );

    // Le client abaisse sa limite pour Coca-Cola sous le poids de sa position (environ 0,3 %)
    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Portefeuilles" })
      .click();
    await page.getByRole("link", { name: "Alertes" }).click();
    await page.getByRole("button", { name: "Modifier les limites" }).click();
    const editing = page.getByRole("dialog", { name: "Limites de risque" });
    await editing.getByRole("button", { name: "Ajouter une exception" }).click();
    await editing.getByLabel("Exception 1 : symbole (KO…)").fill("KO");
    await editing.getByLabel("Exception 1 : seuil en %").fill("0,2");
    await editing.getByRole("button", { name: "Enregistrer" }).click();

    // Le contrôle a lieu après l'enregistrement ; l'alerte arrive par WebSocket (RSK-04). La
    // notification paraît dès l'avis (6 s), la carte après sa relecture : la notification d'abord.
    await expect(
      page.getByRole("status").filter({ hasText: "Nouvelle alerte de risque" }),
    ).toBeVisible({ timeout: 15_000 });
    const alert = alertsCard.getByRole("listitem").first();
    await expect(alert).toContainText(/Limite (bloquante|d'alerte) dépassée/, { timeout: 15_000 });
    await expect(alert).toContainText(
      /KO : 0,\d\s%\sdu portefeuille, au-delà de la limite de 0,2\s%\s\((bloquante|alerte)\)\./,
    );
    await expect(alert).toContainText("après un changement de limites");
    await alert.getByRole("button", { name: "Marquer comme lue" }).click();
    await expect(alert).toContainText(/Lue le \d\d\/\d\d\/\d{4}/);
    await expect(alertsCard).toContainText("À retenir : une limite est dépassée en ce moment");
    await expectNoAccessibilityViolation(page);
    // La capture montre la carte seule : les notifications sont fermées une à une
    const closeButtons = page.getByRole("button", { name: "Fermer la notification" });
    for (let remaining = await closeButtons.count(); remaining > 0; remaining -= 1) {
      await closeButtons.first().click();
      await expect(closeButtons).toHaveCount(remaining - 1);
    }
    await alertsCard.screenshot({ path: testInfo.outputPath("alerte.png") });

    expect(consoleProblems).toEqual([]);
  });
});
