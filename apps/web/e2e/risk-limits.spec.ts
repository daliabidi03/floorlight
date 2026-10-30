import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

/** Un clic de fermeture, puis toutes les notifications fermées en 10 s au plus. */
const CLOSE_CLICK_TIMEOUT_MS = 1_000;
const CLOSE_ALL_TIMEOUT_MS = 10_000;

async function expectNoAccessibilityViolation(page: Page) {
  const results = await analyzeAccessibility(page);
  expect(results.violations).toEqual([]);
}

/**
 * Les captures montrent la carte seule : les notifications sont fermées une à une. Une
 * notification peut aussi se fermer seule (sa durée de vie) pendant la boucle : compter celles
 * qui restent après chaque clic échouait sous charge (CI du 30/10/2026). Le bloc recommence donc
 * jusqu'à ce qu'il n'en reste aucune.
 */
async function closeNotifications(page: Page) {
  const closeButtons = page.getByRole("button", { name: "Fermer la notification" });
  await expect(async () => {
    if ((await closeButtons.count()) > 0) {
      await closeButtons.first().click({ timeout: CLOSE_CLICK_TIMEOUT_MS });
    }
    await expect(closeButtons).toHaveCount(0, { timeout: CLOSE_CLICK_TIMEOUT_MS });
  }).toPass({ timeout: CLOSE_ALL_TIMEOUT_MS });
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
 * Tranche C6a de la Phase 4 sur la plateforme réelle (RSK-01, RSK-03), limites à deux seuils
 * (ADR-012 D21) : Coca-Cola cote autour de 90 USD. 500 titres (environ 45 % de 100 000 USD)
 * dépassent l'avertissement de la plateforme (40 %) : feu orange, l'ordre reste possible. 700 titres
 * (environ 64 %) dépassent le blocage (60 %) : feu rouge, envoi bloqué. Le client relève son seuil de
 * blocage pour Coca-Cola à 80 % : l'ordre est permis.
 */
test.describe("limites de risque sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un ordre concentré est signalé, un ordre trop concentré bloqué, puis permis quand le client relève son seuil", async ({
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

    await prepareCocaColaPurchase(page, "500");
    const light = page.getByRole("region", { name: "Feu de risque" });
    await expect(light).toContainText("Feu orange");
    await expect(light).toContainText(
      /Avertissement : KO : 0,0\s%\s→ 4\d,\d\s%\sdu portefeuille, au-delà du seuil d'avertissement de 40\s%\s: l'ordre passe, il serait bloqué au-delà de 60\s%\./,
    );
    await expect(light).toContainText(/avertissement au-delà de 40\s% · blocage au-delà de 60\s%/);
    await expect(page.getByRole("button", { name: "Acheter 500 KO" })).toBeEnabled();
    await light.screenshot({ path: testInfo.outputPath("feu-orange-avertissement.png") });

    await page.getByLabel("Quantité", { exact: true }).fill("700");
    await expect(light).toContainText("Feu rouge");
    await expect(light).toContainText("Ordre bloqué par une limite de risque");
    await expect(light).toContainText(
      /Bloqué : KO : 0,0\s%\s→ 6\d,\d\s%\sdu portefeuille, au-delà du seuil de blocage de 60\s%\./,
    );
    await expect(page.getByRole("button", { name: "Acheter 700 KO" })).toBeDisabled();
    await expectNoAccessibilityViolation(page);
    await light.screenshot({ path: testInfo.outputPath("feu-rouge.png") });

    // Le client relève son seuil de blocage pour Coca-Cola, depuis la page de son portefeuille
    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Portefeuilles" })
      .click();
    await page.getByRole("link", { name: "Concentration" }).click();
    await page.getByRole("button", { name: "Modifier les limites" }).click();
    const editing = page.getByRole("dialog", { name: "Limites de risque" });
    await editing.getByRole("button", { name: "Ajouter une exception" }).click();
    await editing.getByLabel("Exception 1 : symbole (KO…)").fill("KO");
    await editing.getByLabel("Exception 1 : blocage en %").fill("80");
    await editing.getByRole("button", { name: "Enregistrer" }).click();
    const limits = page.getByRole("table", { name: "Limites de risque du portefeuille" });
    await expect(limits).toContainText("Votre règle");
    await expect(limits).toContainText(/Chaque instrument40\s%60\s%/);
    await expect(limits).toContainText(/KO—aucun80\s%Votre règle/);
    await expectNoAccessibilityViolation(page);
    await closeNotifications(page);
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
    await editing.getByLabel("Exception 1 : blocage en %").fill("0,2");
    await editing.getByRole("button", { name: "Enregistrer" }).click();

    // Le contrôle a lieu après l'enregistrement ; l'alerte arrive par WebSocket (RSK-04). La
    // notification paraît dès l'avis (6 s), la carte après sa relecture : la notification d'abord.
    await expect(
      page.getByRole("status").filter({ hasText: "Nouvelle alerte de risque" }),
    ).toBeVisible({ timeout: 15_000 });
    const alert = alertsCard.getByRole("listitem").first();
    await expect(alert).toContainText("Seuil de blocage dépassé", { timeout: 15_000 });
    await expect(alert).toContainText(
      /KO : 0,\d\s%\sdu portefeuille, au-delà du seuil de blocage de 0,2\s%\./,
    );
    await expect(alert).toContainText("après un changement de limites");
    await alert.getByRole("button", { name: "Marquer comme lue" }).click();
    await expect(alert).toContainText(/Lue le \d\d\/\d\d\/\d{4}/);
    await expect(alertsCard).toContainText("À retenir : une limite est dépassée en ce moment");
    await expectNoAccessibilityViolation(page);
    await closeNotifications(page);
    await alertsCard.screenshot({ path: testInfo.outputPath("alerte.png") });

    expect(consoleProblems).toEqual([]);
  });
});
