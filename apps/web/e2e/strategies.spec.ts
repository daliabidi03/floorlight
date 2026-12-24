import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

import {
  BACKTEST_PARAMETERS,
  BACKTEST_RISK,
  BACKTEST_STRATEGIES,
  openBacktestSection,
} from "./backtest-form";
import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

/** Un backtest de 4 stratégies sur 5 ans prend quelques secondes ; la CI a 2 processeurs. */
const BACKTEST_TIMEOUT_MS = 60_000;
/** Une minute pour le ticker, une pour que l'écran relise, et de la marge sur la CI. */
const LIVE_DECISION_TIMEOUT_MS = 150_000;
/** 200 rejeux de 5 ans (EXT-15), ou 24 réglages (EXT-14), sur le même worker. */
const ROBUSTNESS_TIMEOUT_MS = 240_000;

/**
 * Lance le backtest du formulaire et attend son résultat. Renvoie son nom, celui que le serveur
 * donne par défaut : « KO du 26/10/2021 au 26/10/2026 ».
 */
async function runBacktest(page: Page): Promise<string> {
  const firstDay = await page.getByLabel("Début", { exact: true }).inputValue();
  const lastDay = await page.getByLabel("Fin", { exact: true }).inputValue();
  // Les champs s'écrivent jj/mm/aaaa (EXT-243, A.2 n° 10), comme le nom donné par le serveur
  const name = `KO du ${firstDay} au ${lastDay}`;
  await page.getByRole("button", { name: "Lancer le backtest" }).click();
  await expect(page.getByRole("heading", { level: 2, name })).toBeVisible({
    timeout: BACKTEST_TIMEOUT_MS,
  });
  return name;
}

/**
 * Stratégies et backtesting sur la plateforme démarrée (ANA-03 à ANA-05, NFR-01) : le formulaire
 * lit la bibliothèque et l'historique de market-engine, le job part dans la file, le worker
 * `market-jobs` le calcule, core-api relaie sa progression, et le résultat se rouvre par son
 * adresse.
 */
test.describe("stratégies sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("une stratégie tourne en direct, explique sa décision et s'arrête (EXT-16)", async ({
    page,
  }) => {
    test.setTimeout(LIVE_DECISION_TIMEOUT_MS + 90_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "direct");
    await page.goto("/portfolios");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Direct");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Direct" })).toBeVisible();

    await page.goto("/strategies");
    await openBacktestSection(page, BACKTEST_PARAMETERS);
    await expect(page.getByLabel("Début")).not.toHaveValue("");
    await runBacktest(page);
    await page.getByLabel("Stratégie à tester").selectOption({ label: "Momentum" });
    await page.getByLabel("Capital alloué (USD)").fill("1000");
    await page.getByRole("button", { name: "Faire tourner en direct" }).click();
    await expect(page.getByText("Stratégie lancée")).toBeVisible();

    const follow = page.getByRole("button", { name: "Suivre Momentum sur KO" });
    await expect(follow).toBeVisible();
    await follow.click();
    const details = page.getByRole("dialog", { name: "Momentum sur KO" });
    // Le ticker passe chaque minute, l'écran relit au même rythme
    await expect(details.getByRole("table", { name: "Décisions de la stratégie" })).toContainText(
      /parce que|Aucune condition/,
      { timeout: LIVE_DECISION_TIMEOUT_MS },
    );
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);

    await details.getByRole("button", { name: "Arrêter la stratégie" }).click();
    await expect(details.getByRole("button", { name: "Arrêter la stratégie" })).toBeHidden();
    // Par le bouton : Échap ferme d'abord l'éventuel avis d'ordre exécuté, arrivé entre-temps
    await details.getByRole("button", { name: "Fermer" }).click();
    await expect(
      page.getByRole("table", { name: "Mes stratégies en direct" }).getByText("Arrêtée"),
    ).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });

  test("un client éprouve son résultat : surapprentissage, éventail, Mes analyses", async ({
    page,
  }, testInfo) => {
    test.setTimeout(ROBUSTNESS_TIMEOUT_MS * 2 + 60_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "robustesse");
    await page.goto("/strategies");
    await openBacktestSection(page, BACKTEST_PARAMETERS);
    await expect(page.getByLabel("Début")).not.toHaveValue("");
    const name = await runBacktest(page);
    await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();

    await page.getByLabel("Stratégie à tester").selectOption({ label: "Momentum" });
    await page.getByRole("button", { name: "Chercher le surapprentissage" }).click();
    await expect(page.getByRole("heading", { name: /^Réglage de Momentum sur KO/ })).toBeVisible({
      timeout: ROBUSTNESS_TIMEOUT_MS,
    });
    await expect(page.getByRole("table", { name: /Séances vues jusqu'au/ })).toBeVisible();
    await expect(page.locator("dt", { hasText: "Sharpe dégonflé" })).toBeVisible();

    await page.getByRole("button", { name: "Voir 200 chemins possibles" }).click();
    await expect(
      page.getByRole("heading", { name: /^200 chemins possibles pour Momentum/ }),
    ).toBeVisible({
      timeout: ROBUSTNESS_TIMEOUT_MS,
    });
    await expect(page.getByText(/Neuf chemins sur dix/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pire baisse de chaque chemin" })).toBeVisible();
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);

    await page.goto("/my-analyses");
    await page.getByRole("link", { name: /Momentum sur KO : 200 chemins/ }).click();
    await expect(
      page.getByRole("heading", { name: /^200 chemins possibles pour Momentum/ }),
    ).toBeVisible();

    await page.goto("/my-analyses");
    await page.getByRole("link", { name: "Réglage de Momentum sur KO" }).click();
    await expect(page.getByRole("heading", { name: /^Réglage de Momentum sur KO/ })).toBeVisible();

    expect(consoleProblems, testInfo.title).toEqual([]);
  });

  test("un client compare quatre stratégies, puis rouvre le résultat", async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "strategies");
    await page.goto("/strategies");

    await openBacktestSection(page, BACKTEST_PARAMETERS);
    await expect(page.getByLabel("Début")).not.toHaveValue("");
    await openBacktestSection(page, BACKTEST_STRATEGIES);
    await expect(
      page.getByRole("list", { name: "Stratégies choisies" }).getByRole("listitem"),
    ).toHaveCount(4);
    // Un préréglage remplit stratégies, période et protections ; « Les classiques » revient au départ
    await page.getByRole("button", { name: /^Jouer les retournements/ }).click();
    await openBacktestSection(page, BACKTEST_RISK);
    await expect(page.getByLabel("Stop-loss (%)", { exact: true })).toHaveValue("5");
    await expect(
      page.getByRole("list", { name: "Stratégies choisies" }).getByRole("listitem"),
    ).toHaveCount(3);
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.getByRole("button", { name: /^Les classiques/ }).click();
    await expect(page.getByLabel("Stop-loss (%)", { exact: true })).toHaveValue("");
    await expect(
      page.getByRole("list", { name: "Stratégies choisies" }).getByRole("listitem"),
    ).toHaveCount(4);
    const started = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/v1/market/backtests" &&
        response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Lancer le backtest" }).click();
    expect((await started).status()).toBe(202);

    // Le calcul fini, l'adresse passe au résultat : courbes, « À retenir » et mesures
    await expect(page).toHaveURL(/\?backtest=/, { timeout: BACKTEST_TIMEOUT_MS });
    const curves = page.getByRole("region", { name: "Valeur de chaque stratégie" });
    await expect(
      curves.getByRole("group", { name: "Graphique : valeur de chaque stratégie" }),
    ).toBeVisible();
    await expect(curves.getByText(/ en tête : /)).toBeVisible();
    const metrics = page.getByRole("table", { name: "Mesures de chaque stratégie" });
    // Une ligne par mesure (9), une colonne par stratégie (4)
    await expect(metrics.getByRole("row")).toHaveCount(10);
    await expect(metrics.getByRole("columnheader")).toHaveCount(5);
    await expect(metrics).toContainText("Achat-conservation");

    const accessibility = await analyzeAccessibility(page);
    expect(accessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await page.screenshot({ path: testInfo.outputPath("strategies.png"), fullPage: true });

    // Rouvert depuis son adresse, sans recalcul
    await page.reload();
    await expect(page.getByRole("table", { name: "Mesures de chaque stratégie" })).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });

  test("un client construit une stratégie sans code et la compare à la référence", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "constructeur");
    await page.goto("/strategies");
    await openBacktestSection(page, BACKTEST_PARAMETERS);
    await expect(page.getByLabel("Début")).not.toHaveValue("");

    await openBacktestSection(page, BACKTEST_STRATEGIES);
    await page.getByRole("button", { name: "Construire une stratégie" }).click();
    const builder = page.getByRole("dialog", { name: "Construire une stratégie" });
    await builder.getByLabel("Nom").fill("Tendance sur 50 séances");
    for (const title of ["Acheter quand", "Vendre quand"]) {
      // Le cours comparé à sa moyenne sur 50 séances (au lieu de 20)
      await builder.getByRole("region", { name: title }).getByLabel("Période (séances)").fill("50");
    }
    await builder.getByLabel("Stop-loss (%)", { exact: true }).fill("8");
    const french = builder.getByRole("region", { name: "La stratégie en français" });
    await expect(french).toContainText(
      "Acheter quand le cours de clôture passe au-dessus de la moyenne mobile simple sur 50 séances.",
    );
    await expect(french).toContainText(
      "Stop-loss : vendre si le cours clôture 8 % sous le prix moyen d'entrée.",
    );
    const accessibility = await analyzeAccessibility(page);
    expect(accessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await builder.getByRole("button", { name: "Ajouter à la comparaison" }).click();
    // Les cartes seules : celle de la stratégie construite contient aussi la liste de ses règles
    await expect(
      page.getByRole("list", { name: "Stratégies choisies" }).locator(":scope > li"),
    ).toHaveCount(5);

    await page.getByRole("button", { name: "Lancer le backtest" }).click();
    await expect(page).toHaveURL(/\?backtest=/, { timeout: BACKTEST_TIMEOUT_MS });
    // Les mesures dans l'onglet ouvert d'abord (« Vue d'ensemble »), puis les règles dans
    // l'onglet « Explication » de l'analyse (EXT-236-R2, image 1)
    await expect(
      page.getByRole("table", { name: "Mesures de chaque stratégie" }).getByRole("columnheader"),
    ).toHaveCount(6);
    await page.getByRole("tab", { name: "Explication" }).click();
    const rules = page.getByRole("region", { name: "Règles de chaque stratégie" });
    await expect(rules).toContainText("Tendance sur 50 séances");
    await expect(rules).toContainText("construite sans code");
    expect(consoleProblems).toEqual([]);
  });

  test("un client retrouve ses backtests dans « Mes analyses », les compare et télécharge le rapport PDF", async ({
    page,
  }, testInfo) => {
    test.setTimeout(180_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "analyses");
    await page.goto("/strategies");
    await openBacktestSection(page, BACKTEST_PARAMETERS);
    await expect(page.getByLabel("Début")).not.toHaveValue("");
    const fiveYears = await runBacktest(page);
    // Le second sur une période plus courte : un autre nom, des périodes différentes
    const lastDay = await page.getByLabel("Fin", { exact: true }).inputValue();
    await page
      .getByLabel("Début", { exact: true })
      .fill(`${lastDay.slice(0, 6)}${String(Number(lastDay.slice(6, 10)) - 2)}`);
    const twoYears = await runBacktest(page);
    expect(twoYears).not.toBe(fiveYears);

    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Mes analyses" })
      .click();
    // « Mes analyses » range chaque type dans son onglet (EXT-29, lot 5)
    await page.getByRole("tab", { name: "Backtests" }).click();
    const list = page.getByRole("table", { name: "Mes backtests" });
    // L'en-tête et mes deux backtests, le plus récent en premier
    await expect(list.getByRole("row")).toHaveCount(3);
    await page.getByRole("checkbox", { name: `Comparer ${fiveYears}` }).check();
    await page.getByRole("checkbox", { name: `Comparer ${twoYears}` }).check();
    await expect(page).toHaveURL(/[?&]compare=/);
    await expect(
      page.getByRole("group", { name: "Graphique : valeur de chaque courbe, en base 100" }),
    ).toBeVisible();
    await expect(page.getByText("Périodes différentes")).toBeVisible();
    // La meilleure stratégie de chaque backtest, côte à côte
    await expect(
      page.getByRole("table", { name: "Mesures des courbes comparées" }).getByRole("columnheader"),
    ).toHaveCount(3);
    const accessibility = await analyzeAccessibility(page);
    expect(accessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await page.screenshot({ path: testInfo.outputPath("mes-analyses.png"), fullPage: true });

    const downloaded = page.waitForEvent("download");
    await list.getByRole("button", { name: `Rapport PDF de ${fiveYears}` }).click();
    const report = await downloaded;
    expect(report.suggestedFilename()).toBe("backtest-KO-rapport.pdf");
    const content = await readFile(await report.path());
    expect(content.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    await report.saveAs(testInfo.outputPath("rapport-backtest.pdf"));

    // Rouvert depuis la liste, sans recalcul
    await list.getByRole("link", { name: `Rouvrir ${fiveYears}` }).click();
    await expect(page.getByRole("heading", { level: 2, name: fiveYears })).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });

  test("un client ajoute une stratégie de la bibliothèque, lit ses chiffres, son journal des ordres et la barre d'état (EXT-232)", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "espace-backtest");
    await page.goto("/strategies");
    await openBacktestSection(page, BACKTEST_PARAMETERS);
    await expect(page.getByLabel("Début")).not.toHaveValue("");

    // Le catalogue s'ouvre dans un tiroir ; la stratégie ajoutée rejoint les quatre de départ
    await openBacktestSection(page, BACKTEST_STRATEGIES);
    await page.getByRole("button", { name: "Bibliothèque" }).click();
    const library = page.getByRole("dialog", { name: "Bibliothèque de stratégies" });
    await library.getByRole("button", { name: "Ajouter Retour à la moyenne" }).click();
    await page.keyboard.press("Escape");
    await expect(library).toBeHidden();
    await expect(
      page.getByRole("list", { name: "Stratégies choisies" }).locator(":scope > li"),
    ).toHaveCount(5);
    await runBacktest(page);

    // Au centre : les chiffres de la stratégie détaillée, d'abord la dernière ajoutée
    await expect(page.getByLabel("Chiffres clés : Retour à la moyenne")).toBeVisible();
    await page.getByLabel("Stratégie détaillée").selectOption({ label: "Momentum" });
    await expect(page.getByLabel("Chiffres clés : Momentum")).toContainText("Transactions");
    // Le journal des ordres que le moteur a passés pour elle, dans l'onglet « Transactions »
    // de l'analyse (EXT-236-R2, image 1)
    await page.getByRole("tab", { name: "Transactions" }).click();
    const journal = page.getByRole("table", { name: "Journal des ordres : Momentum" });
    await expect(journal).toBeVisible();
    await expect(journal.getByRole("row").nth(1)).toContainText(/Achat|Vente/);
    // La référence se masque et se remontre dans la légende des courbes
    const reference = page
      .getByRole("region", { name: "Valeur de chaque stratégie" })
      .getByRole("button", { name: "Achat-conservation" });
    await reference.click();
    await expect(reference).toHaveAttribute("aria-pressed", "false");
    await reference.click();
    await expect(reference).toHaveAttribute("aria-pressed", "true");
    // Dessous : la barre d'état et ses vraies valeurs, dont la durée du calcul lue sur son job
    const status = page.getByLabel("État du backtest");
    await expect(status).toContainText("Séances");
    await expect(status).toContainText(/Calcul\s*[\d,]+ s/);
    await expect(status).toContainText("Historique réel");

    const accessibility = await analyzeAccessibility(page);
    expect(accessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    expect(consoleProblems).toEqual([]);
  });
});
