import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { closeNotifications } from "./notifications";
import { chooseInstrument } from "./orders";
import {
  collectConsoleProblems,
  INTERFACE_STRUCTURE_ONLY,
  isAgainstRunningStack,
  openAdminSession,
  signIn,
  signInAsNewClient,
} from "./session";

async function expectNoAccessibilityViolation(page: Page) {
  const results = await analyzeAccessibility(page);
  expect(results.violations).toEqual([]);
}

/**
 * Dernier message affiché (« Ordre exécuté », « Ordre en attente »…), lu puis fermé comme le ferait
 * l'utilisateur : en bas à droite, il cacherait sinon les boutons de la liste des ordres.
 */
async function lastToastTitle(page: Page, titles: string[]): Promise<string> {
  const toast = page
    .getByRole("status")
    .filter({ hasText: new RegExp(titles.join("|")) })
    .last();
  await expect(toast).toBeVisible();
  const text = (await toast.textContent()) ?? "";
  const title = titles.find((candidate) => text.includes(candidate)) ?? "";
  await page
    .getByRole("region", { name: /^Notifications/ })
    .getByRole("listitem")
    .filter({ hasText: title })
    .last()
    .getByRole("button", { name: "Fermer la notification" })
    .click();
  return title;
}

test.describe("écran Trader (interface seule)", () => {
  test.skip(isAgainstRunningStack, INTERFACE_STRUCTURE_ONLY);

  test(`le ticket, l'estimation et les ordres respectent WCAG 2.2 AA (thème fixe de l'espace, EXT-88)`, async ({
    page,
  }) => {
    await openAdminSession(page);

    await page.goto("/trade?symbol=KO");
    await page.getByLabel("Quantité", { exact: true }).fill("10");
    await expect(page.getByRole("region", { name: "Coût estimé" })).toContainText("Prix estimé");
    // Feu de risque (RSK-01) : bloqué, avec ses raisons ; le bouton d'envoi est désactivé
    await expect(page.getByRole("region", { name: "Feu de risque" })).toContainText(
      "Ordre bloqué par une limite de risque",
    );
    await expect(page.getByRole("button", { name: "Acheter 10 KO" })).toBeDisabled();
    // Le statut reste écrit ; son explication est derrière ⓘ (EXT-242, B.4)
    const orders = page.getByRole("table", { name: "Ordres du portefeuille" });
    await expect(orders).toContainText("En attente");
    await orders.getByRole("button", { name: "C'est quoi : ce statut" }).first().click();
    await expect(page.getByText(/Le cours n'a pas encore atteint votre limite\./)).toBeVisible();
    await expectNoAccessibilityViolation(page);
  });
});

/**
 * Tranche C2 de la Phase 4 sur la plateforme réelle (TRD-01, TRD-02, TRD-04), en deux parcours
 * indépendants : un client neuf achète Airbus (en euros) depuis un portefeuille en dollars ; un
 * autre pose, modifie et annule un ordre à cours limité. Le modèle d'exécution est le vrai
 * (market-engine) ; selon l'heure, Euronext Paris est ouvert (exécution, conversion tracée au
 * journal) ou fermé (ordre en attente).
 */
test.describe("ordres sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("quantité et envoi du ticket au premier écran à 1 280 × 720", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await signIn(page, "trader@floorlight.test");
    try {
      for (const route of ["/trade", "/trade?symbol=KO"]) {
        await page.goto(route);
        const ticket = page.getByRole("region", { name: "Votre ordre" });
        await expect(ticket.getByRole("textbox", { name: "Quantité", exact: true })).toBeInViewport(
          {
            ratio: 1,
          },
        );
        await expect(ticket.locator('button[type="submit"]')).toBeInViewport({ ratio: 1 });
      }
    } finally {
      await page.getByRole("button", { name: /Mon compte/ }).click();
      await page.getByRole("button", { name: "Se déconnecter" }).click();
      await expect(page.getByRole("heading", { name: "Se connecter", level: 1 })).toBeVisible();
    }
  });

  /** Un client neuf et son portefeuille en dollars, ouvert depuis la navigation de l'application. */
  async function openDollarPortfolio(page: Page, prefix: string, name: string) {
    await signInAsNewClient(page, prefix);
    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Portefeuilles" })
      .click();
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill(name);
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  }

  test("un client achète depuis une fiche actif ; le journal trace la conversion", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await openDollarPortfolio(page, "ordres", "Ordres en dollars");

    // Depuis la fiche d'Airbus, le bouton Trader ouvre le ticket sur l'instrument
    await page.goto("/markets/AIR");
    await page.getByRole("link", { name: "Trader AIR" }).click();
    await expect(page).toHaveURL(/\/trade\?symbol=AIR$/);
    await page.getByLabel("Quantité", { exact: true }).fill("10");
    const estimate = page.getByRole("region", { name: "Coût estimé" });
    await expect(estimate).toContainText(/Prix estimé|L'ordre attendrait/);
    // D'où vient chaque valeur, et le carnet simulé autour du dernier prix (EXT-74, EXT-75)
    await expect(estimate).toContainText("D'où viennent ces valeurs");
    const book = page.getByRole("region", { name: "Carnet d'ordres" });
    await expect(book).toContainText("Simulé");
    await expect(
      book.getByRole("table", { name: /Carnet d'ordres simulé de AIR/ }).getByRole("row"),
    ).not.toHaveCount(1);
    await page.getByRole("button", { name: "Comment trader ici" }).click();
    const guide = page.getByRole("dialog", { name: "Comment trader ici" });
    await expect(guide.getByRole("table")).toContainText("Actions");
    await page.keyboard.press("Escape");
    await expectNoAccessibilityViolation(page);
    await page.screenshot({ path: testInfo.outputPath("ticket.png"), fullPage: true });

    await page.getByRole("button", { name: "Acheter 10 AIR" }).click();
    const outcome = await lastToastTitle(page, ["Ordre exécuté", "Ordre en attente"]);
    // La notification de l'exécution peut recouvrir le bouton de l'ordre (série réelle du 16/11)
    await closeNotifications(page);
    const orders = page.getByRole("table", { name: "Ordres du portefeuille" });
    // Un clic sur l'ordre ouvre son analyse (EXT-76)
    await orders.getByRole("button", { name: "Analyser l'ordre : Achat de 10 AIR" }).click();
    const analysis = page.getByRole("dialog", { name: "Analyse : Achat de 10 AIR" });
    await expect(analysis).toContainText("Aucune raison écrite");
    await expect(analysis).toContainText("Le risque au moment de l'ordre");
    await page.keyboard.press("Escape");
    if (outcome === "Ordre exécuté") {
      await expect(orders).toContainText("Exécuté");
      // Au journal : l'achat en dollars, converti depuis l'euro au taux du moment
      await page.goto("/portfolios");
      await page.getByRole("link", { name: "Ordres en dollars" }).click();
      const journal = page.getByRole("table", { name: "Journal des mouvements de liquidités" });
      await expect(journal).toContainText("Achat de 10 AIR");
      await expect(journal).toContainText(/1 EUR = [\d\s,]+ USD/);
      await expect(journal).toContainText("EURUSD");
      await page.screenshot({
        path: testInfo.outputPath("journal-conversion.png"),
        fullPage: true,
      });
    } else {
      await expect(orders).toContainText("La place est fermée");
    }
    expect(consoleProblems).toEqual([]);
  });

  test("un client pose, modifie et annule un ordre à cours limité ; la vente à découvert est refusée", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await openDollarPortfolio(page, "limite", "Ordre limité");

    // Ordre à cours limité très bas : il attend ; modifié, puis annulé
    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Trader" })
      .click();
    await chooseInstrument(page, "AIR");
    await page.getByLabel("Type d'ordre", { exact: true }).selectOption("LIMIT");
    await page.getByLabel("Quantité", { exact: true }).fill("5");
    await page.getByLabel("Cours limite (EUR)", { exact: true }).fill("1");
    await page.getByLabel("Validité", { exact: true }).selectOption("GTC");
    await page.getByRole("button", { name: "Acheter 5 AIR" }).click();
    await lastToastTitle(page, ["Ordre en attente"]);
    const orders = page.getByRole("table", { name: "Ordres du portefeuille" });
    const pendingRow = orders.getByRole("row").filter({ hasText: "limite 1" });
    await expect(pendingRow).toContainText("En attente");
    await pendingRow.getByRole("button", { name: "Modifier l'ordre AIR" }).click();
    const modify = page.getByRole("dialog", { name: "Modifier l'ordre AIR" });
    await modify.getByLabel("Quantité totale").fill("6");
    await modify.getByRole("button", { name: "Enregistrer" }).click();
    await lastToastTitle(page, ["Ordre modifié"]);
    await expect(pendingRow).toContainText("0 / 6");
    await pendingRow.getByRole("button", { name: "Annuler l'ordre AIR" }).click();
    await lastToastTitle(page, ["Ordre annulé"]);
    await expect(orders.getByRole("row").filter({ hasText: "limite 1" })).toContainText("Annulé");
    await page.screenshot({ path: testInfo.outputPath("ordres.png"), fullPage: true });

    expect(consoleProblems).toEqual([]);

    // Cas d'erreur : vendre ce que l'on ne détient pas (vente à découvert fermée, ADR-012 D1). Le
    // navigateur journalise lui-même la réponse 422 de l'estimation : seule ligne admise.
    await page.getByLabel("Type d'ordre", { exact: true }).selectOption("MARKET");
    await page.getByRole("radio", { name: "Vendre" }).click();
    await page.getByLabel("Quantité", { exact: true }).fill("1000");
    await expect(page.getByText(/La vente à découvert n'est pas ouverte/)).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("vente-a-decouvert.png") });
    expect(new Set(consoleProblems)).toEqual(
      new Set(["error : Failed to load resource: the server responded with a status of 422 ()"]),
    );
  });
});
