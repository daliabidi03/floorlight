import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { closeNotifications } from "./notifications";
import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";
import { chooseInstrument } from "./orders";

async function expectNoAccessibilityViolation(page: Page) {
  const results = await analyzeAccessibility(page);
  expect(results.violations).toEqual([]);
}

/** Ouvre l'écran Trader depuis la navigation et prépare un achat de Coca-Cola. */
async function prepareCocaColaPurchase(page: Page, quantity: string) {
  await page
    .getByRole("navigation", { name: "Navigation principale" })
    .getByRole("link", { name: "Trader" })
    .click();
  await chooseInstrument(page, "KO");
  await page.getByLabel("Quantité", { exact: true }).fill(quantity);
}

/** Les liquidités d'un portefeuille neuf (USD). */
const OPENING_CASH = 100_000;
/** Part visée pour le feu orange : entre l'avertissement (40 %) et le blocage (60 %). */
const WARNING_SHARE = 0.5;
/** Part visée pour le feu rouge : au-delà du blocage (60 %), sous l'exception du client (80 %). */
const BLOCKING_SHARE = 0.7;

/**
 * Le prix estimé de Coca-Cola, tel que l'écran Trader l'affiche : les quantités suivent le cours du
 * moment, que le marché simulé fait dériver d'une séance à l'autre (90 USD un jour, 100 USD un autre).
 */
async function cocaColaPrice(page: Page): Promise<number> {
  const estimate = page.getByRole("region", { name: "Coût estimé" });
  await expect(estimate).toContainText("Prix estimé");
  const price = await estimate.getByRole("definition").first().textContent();
  return Number((price ?? "").replace(/[^\d,]/g, "").replace(",", "."));
}

function quantityFor(share: number, price: number): string {
  return String(Math.round((share * OPENING_CASH) / price));
}

/**
 * Tranche C6a de la Phase 4 sur la plateforme réelle (RSK-01, RSK-03), limites à deux seuils
 * (ADR-012 D21) : une part d'environ 50 % de 100 000 USD en Coca-Cola dépasse l'avertissement de la
 * plateforme (40 %) : feu orange, l'ordre reste possible. Environ 70 % dépasse le blocage (60 %) : feu
 * rouge, envoi bloqué. Le client relève son seuil de blocage pour Coca-Cola à 80 % : l'ordre est
 * permis.
 */
test.describe("limites de risque sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un ordre concentré est signalé, un ordre trop concentré bloqué, puis permis quand le client relève son seuil", async ({
    page,
  }, testInfo) => {
    // Parcours long (compte neuf, plusieurs écrans, audit d'accessibilité) : 34 s sur la CI
    test.setTimeout(60_000);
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

    await prepareCocaColaPurchase(page, "1");
    const price = await cocaColaPrice(page);
    const warned = quantityFor(WARNING_SHARE, price);
    const blocked = quantityFor(BLOCKING_SHARE, price);
    await page.getByLabel("Quantité", { exact: true }).fill(warned);
    const light = page.getByRole("region", { name: "Feu de risque" });
    await expect(light).toContainText("Feu orange");
    await expect(light).toContainText(
      /Avertissement : KO : 0,0\s%\s→ [45]\d,\d\s%\sdu portefeuille, au-delà du seuil d'avertissement de 40\s%\s: l'ordre passe, il serait bloqué au-delà de 60\s%\./,
    );
    await expect(light).toContainText(/avertissement au-delà de 40\s% · blocage au-delà de 60\s%/);
    await expect(page.getByRole("button", { name: `Acheter ${warned} KO` })).toBeEnabled();
    await light.screenshot({ path: testInfo.outputPath("feu-orange-avertissement.png") });

    await page.getByLabel("Quantité", { exact: true }).fill(blocked);
    await expect(light).toContainText("Feu rouge");
    await expect(light).toContainText("Ordre bloqué par une limite de risque");
    await expect(light).toContainText(
      /Bloqué : KO : 0,0\s%\s→ [67]\d,\d\s%\sdu portefeuille, au-delà du seuil de blocage de 60\s%\./,
    );
    await expect(page.getByRole("button", { name: `Acheter ${blocked} KO` })).toBeDisabled();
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

    await prepareCocaColaPurchase(page, blocked);
    await expect(light).not.toContainText("Ordre bloqué");
    await expect(light).toContainText(/Feu (orange|vert)/);
    await expect(page.getByRole("button", { name: `Acheter ${blocked} KO` })).toBeEnabled();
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
