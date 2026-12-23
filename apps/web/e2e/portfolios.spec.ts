import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { INTERFACE_PORTFOLIO_ID } from "./interface-portfolios";
import { marketOrder } from "./orders";
import {
  collectConsoleProblems,
  DEMO_PASSWORD,
  INTERFACE_STRUCTURE_ONLY,
  isAgainstRunningStack,
  openAdminSession,
  revealDeferredSections,
  signIn,
  signInAsNewClient,
} from "./session";

/** Un client de démonstration de plusieurs semaines (task seed:demo). */
const DEMO_CLIENT = "demo-c1-056@clients.floorlight.test";

async function expectNoAccessibilityViolation(page: Page) {
  const results = await analyzeAccessibility(page);
  expect(results.violations).toEqual([]);
}

test.describe("écrans des portefeuilles (interface seule)", () => {
  test.skip(isAgainstRunningStack, INTERFACE_STRUCTURE_ONLY);

  test(`la liste et un portefeuille respectent WCAG 2.2 AA (thème fixe de l'espace, EXT-88)`, async ({
    page,
  }) => {
    await openAdminSession(page);

    await page.goto("/portfolios");
    await expect(page.getByRole("link", { name: "Croissance" })).toBeVisible();
    await expectNoAccessibilityViolation(page);

    await page.goto(`/portfolios/${INTERFACE_PORTFOLIO_ID}`);
    await expect(
      page.getByRole("table", { name: "Journal des mouvements de liquidités" }),
    ).toBeVisible();
    // Risque (RSK-02, UI-08) : indicateurs, VaR par méthode, positions et carte des corrélations
    await expect(
      page.getByRole("region", { name: "Indicateurs de risque essentiels" }),
    ).toBeVisible();
    await expect(page.getByRole("table", { name: "Risque de chaque position" })).toBeVisible();
    await expect(
      page.getByRole("table", { name: "Limites de risque du portefeuille" }),
    ).toContainText("Votre règle");
    await expect(
      page.getByRole("table", { name: "Corrélations des rendements journaliers" }),
    ).toBeVisible();
    // Performance (UI-05) : rendements par période face à l'indice
    await expect(
      page.getByRole("table", { name: "Rendement du portefeuille et de l'indice par période" }),
    ).toContainText("Depuis l'ouverture");
    // Après l'ordre (RSK-04) : alertes et effet des dernières exécutions
    await expect(page.getByRole("list", { name: "Alertes du portefeuille" })).toContainText(
      "Seuil de blocage dépassé",
    );
    await expect(
      page.getByRole("table", { name: "Effet des dernières exécutions sur le risque" }),
    ).toBeVisible();
    await expectNoAccessibilityViolation(page);

    // Tableau de bord (UI-02, EXT-89) : la vue d'ensemble, puis les widgets du portefeuille dans
    // leur onglet et le mode « Personnaliser » ; la vue détaillée, derrière le Command Center (EXT-243)
    await page.goto("/dashboard?vue=detail");
    // L'administrateur supervise d'abord : son portefeuille est plus bas, lu à l'approche (ADR-094)
    await revealDeferredSections(page);
    await expect(page.getByRole("region", { name: /Valeur du portefeuille/ })).toBeVisible();
    // EXT-202 : le score de risque et son feu sont dans les quatre chiffres du Poste de commande
    const figures = page.getByRole("region", { name: "Le portefeuille en quatre chiffres" });
    await expect(figures).toContainText("100 / 100");
    await expect(figures).toContainText("Feu rouge");
    await expectNoAccessibilityViolation(page);
    await page.getByRole("tab", { name: "Mes widgets" }).click();
    const widgets = page.getByRole("list", { name: "Widgets du tableau de bord" });
    await expect(widgets).toContainText("Qu'ai-je fait dernièrement ?");
    await expect(widgets).toContainText("Feu rouge · score 100 sur 100");
    await expect(page.getByRole("group", { name: "Villes de la carte" })).toBeVisible();
    await page.getByRole("button", { name: "Personnaliser" }).click();
    await expect(page.getByRole("button", { name: "Monter « Performance »" })).toBeVisible();
    await expectNoAccessibilityViolation(page);

    // Historique des transactions (TRD-05)
    await page.goto("/transactions");
    await expect(page.getByRole("table", { name: "Historique des transactions" })).toContainText(
      "Déclenché par le stop-loss",
    );
    await expectNoAccessibilityViolation(page);
  });
});

/**
 * Tranche C1 de la Phase 4 sur la plateforme réelle (TRD-04, OBJ-04, UI-03) : un client neuf
 * ouvre des portefeuilles dans deux devises, voit leur journal, les renomme et en réinitialise un.
 */
test.describe("portefeuilles sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("le coach explique une position fermée et lit les habitudes (EXT-03)", async ({ page }) => {
    test.setTimeout(120_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "coach");
    await page.goto("/portfolios");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Coach");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Coach" })).toBeVisible();
    const address = page.url();

    await expect(page.getByText("Aucune position fermée pour l'instant")).toBeVisible();

    await expect(marketOrder(page, "Acheter", "KO", "2")).resolves.toContain("Ordre exécuté");
    await page.goto(address);
    await expect(page.getByRole("heading", { name: "Conformité islamique" })).toBeVisible();
    await expect(page.getByRole("table", { name: /Filtre de conformité/ })).toContainText("KO");
    await expect(page.getByText(/norme de charia n° 21/)).toBeHidden();
    await expect(marketOrder(page, "Vendre", "KO", "2")).resolves.toContain("Ordre exécuté");

    await page.goto(address);
    await page.getByRole("tab", { name: /^Fermées/ }).click();
    await page.getByRole("button", { name: "Comprendre la position KO" }).click();
    const debrief = page.getByRole("dialog", { name: "Débriefing de KO" });
    await expect(debrief).toContainText("Vous avez acheté 2 KO");
    await expect(debrief).toContainText("Vous avez fermé la position vous-même.");
    await expect(debrief).toContainText("Aucun stop-loss ne la couvrait");
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.keyboard.press("Escape");

    await expect(page.getByRole("heading", { name: "Vos habitudes de trading" })).toBeVisible();
    await expect(page.getByText("Pas encore assez de positions").first()).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });

  test("un portefeuille tout neuf attend son premier rapport (EXT-12)", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "rapport");
    await page.goto("/portfolios");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Tout neuf");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Tout neuf" })).toBeVisible();

    await page.getByRole("button", { name: "Dernier rapport" }).click();

    await expect(page.getByText("Pas encore de rapport")).toBeVisible();
    await expect(page.getByText(/son premier rapport arrivera lundi prochain/)).toBeVisible();
    // Le navigateur journalise lui-même la réponse 422 : seule ligne admise
    expect(new Set(consoleProblems)).toEqual(
      new Set(["error : Failed to load resource: the server responded with a status of 422 ()"]),
    );
  });

  test("le rapport hebdomadaire se télécharge en PDF et se range dans Mes analyses (EXT-12)", async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const consoleProblems = collectConsoleProblems(page);
    const hasDemoClients = await page.request.post("/api/v1/auth/login", {
      data: { email: DEMO_CLIENT, password: DEMO_PASSWORD },
    });
    test.skip(!hasDemoClients.ok(), "Nécessite un client de plusieurs semaines (task seed:demo).");
    await signIn(page, DEMO_CLIENT);
    await page.goto("/portfolios");
    await page.locator('a[href^="/portfolios/"]').first().click();
    await expect(page.getByRole("heading", { name: "Rapport de la semaine" })).toBeVisible();

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Dernier rapport" }).click();
    const report = await download;
    expect(report.suggestedFilename()).toMatch(/^rapport-\d{4}-\d{2}-\d{2}\.pdf$/);
    const path = testInfo.outputPath("rapport-hebdomadaire.pdf");
    await report.saveAs(path);
    expect((await readFile(path)).subarray(0, 5).toString()).toBe("%PDF-");

    await page.goto("/my-analyses");
    // « Mes analyses » range chaque type dans son onglet (EXT-29, lot 5)
    await page.getByRole("tab", { name: "Rapports" }).click();
    await expect(page.getByRole("heading", { name: "Mes rapports hebdomadaires" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^Télécharger le rapport de / }).first(),
    ).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });

  test("un nouveau client ouvre, renomme et réinitialise ses portefeuilles", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "ptf");

    // Cas vide : aucun portefeuille, l'écran explique et propose d'en ouvrir un
    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Portefeuilles" })
      .click();
    await expect(page.getByRole("heading", { level: 1, name: "Mes portefeuilles" })).toBeVisible();
    await expect(page.getByText("Aucun portefeuille pour l'instant")).toBeVisible();
    await expectNoAccessibilityViolation(page);
    await page.screenshot({ path: testInfo.outputPath("portefeuilles-vide.png"), fullPage: true });

    // Cas nominal : un portefeuille en euros, ouvert sur sa page
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    let dialog = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await dialog.getByLabel("Nom").fill("Actions européennes");
    await dialog.getByLabel("Devise de référence", { exact: true }).selectOption("EUR");
    await dialog.getByLabel("Capital initial (EUR)", { exact: true }).fill("25 000");
    await dialog.getByRole("button", { name: "Ouvrir" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Actions européennes" }),
    ).toBeVisible();
    const indicators = page.getByRole("region", { name: "Indicateurs du portefeuille" });
    await expect(indicators).toContainText(/25\s000,00\sEUR/);
    await expect(indicators).toContainText("tout le portefeuille est en liquidités");
    const journal = page.getByRole("table", { name: "Journal des mouvements de liquidités" });
    await expect(journal).toContainText("Capital initial");
    await expect(journal).toContainText(/\+25\s000,00\sEUR/);
    await expectNoAccessibilityViolation(page);
    await page.screenshot({ path: testInfo.outputPath("portefeuille.png"), fullPage: true });

    // Un deuxième portefeuille, en dinars : 3 décimales, le millime
    await page.getByRole("link", { name: "Tous mes portefeuilles" }).click();
    await page.getByRole("button", { name: "Ouvrir un portefeuille" }).click();
    dialog = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await dialog.getByLabel("Nom").fill("Bourse de Tunis");
    await dialog.getByLabel("Devise de référence", { exact: true }).selectOption("TND");
    await dialog.getByLabel("Capital initial (TND)", { exact: true }).fill("50000,500");
    await dialog.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Bourse de Tunis" })).toBeVisible();
    await expect(indicators).toContainText(/50\s000,500\sTND/);

    // Réinitialisation, après confirmation : le journal la garde
    await page.getByRole("button", { name: "Réinitialiser" }).click();
    dialog = page.getByRole("dialog", { name: "Réinitialiser « Bourse de Tunis » ?" });
    await expect(dialog).toContainText(/repart de 50\s000,500\sTND/);
    await dialog.getByRole("button", { name: "Oui, réinitialiser" }).click();
    await expect(journal.getByRole("row")).toHaveCount(3);
    await expect(journal).toContainText("Réinitialisation");
    await expect(page.getByText(/réinitialisé le/)).toBeVisible();

    // Renommage, puis la liste : deux portefeuilles, chacun dans sa devise
    await page.getByRole("button", { name: "Renommer" }).click();
    dialog = page.getByRole("dialog", { name: "Renommer le portefeuille" });
    await dialog.getByLabel("Nouveau nom").fill("Tunisie");
    await dialog.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Tunisie" })).toBeVisible();
    await page.getByRole("link", { name: "Tous mes portefeuilles" }).click();
    await page.getByText("Comparer les portefeuilles", { exact: true }).click();
    await expect(page.getByRole("link", { name: "Actions européennes" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Tunisie" })).toBeVisible();
    // La phrase « À retenir » de la synthèse s'ouvre derrière ⓘ (EXT-231, ADR-102 D8)
    await page
      .getByRole("region", { name: "Synthèse" })
      .getByRole("button", { name: "C'est quoi : À retenir" })
      .click();
    await expect(page.getByRole("dialog")).toContainText("Tout est encore en liquidités");
    await page.keyboard.press("Escape");
    await page.screenshot({ path: testInfo.outputPath("portefeuilles.png"), fullPage: true });

    expect(consoleProblems).toEqual([]);

    // Cas d'erreur : un nom déjà pris (majuscules comprises) est refusé et expliqué. Le
    // navigateur journalise lui-même la réponse 422 : c'est la seule ligne admise.
    await page.getByRole("button", { name: "Ouvrir un portefeuille" }).click();
    dialog = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await dialog.getByLabel("Nom").fill("actions EUROPÉENNES");
    await dialog.getByRole("button", { name: "Ouvrir" }).click();
    await expect(dialog.getByText("Vous avez déjà un portefeuille de ce nom.")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("portefeuille-nom-pris.png") });
    expect(consoleProblems).toEqual([
      "error : Failed to load resource: the server responded with a status of 422 ()",
    ]);
  });
});
