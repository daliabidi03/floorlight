import { expect, type Locator, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

const SYMBOL = "KO";
/** Cinq ans de séances, quatre modèles en walk-forward : quelques minutes sur la machine de CI. */
const TRAINING_TIMEOUT_MS = 8 * 60_000;
const AUDIT_TIMEOUT_MS = 30_000;
const AUDIT_POLL_INTERVAL_MS = 2_000;

/** L'administrateur lance l'entraînement de KO et attend la fin du calcul. */
async function trainModel(page: Page): Promise<void> {
  await page.goto("/admin/ai-models");
  await expect(page.getByRole("heading", { level: 1, name: "Modèles IA" })).toBeVisible();
  await page.getByRole("button", { name: /^Instrument/ }).click();
  await page.getByRole("combobox", { name: "Choisir l'instrument à modéliser" }).fill(SYMBOL);
  await page
    .getByRole("option", { name: new RegExp(`· ${SYMBOL}\\b`) })
    .first()
    .click();
  await page.getByRole("button", { name: "Lancer l'entraînement" }).click();
  const progress = page.getByRole("region", { name: `Entraînement des modèles de ${SYMBOL}` });
  await expect(progress).toBeVisible();
  await expect(progress).toContainText("Terminé", { timeout: TRAINING_TIMEOUT_MS });
}

/**
 * La version la plus récente devient celle qui prédit (la première l'est d'office). Les versions
 * sont dans leur onglet, la version active en tête (EXT-243, A.2 n° 9) : la plus récente est celle
 * du plus grand numéro, pas forcément la première ligne.
 */
async function activateLatestVersion(page: Page): Promise<Locator> {
  await page.goto(`/admin/ai-models?onglet=versions&instrument=${SYMBOL}`);
  const versions = page.getByRole("table", { name: `Versions des modèles de ${SYMBOL}` });
  await expect(versions.getByRole("rowheader").first()).toBeVisible();
  const numbers = (await versions.getByRole("rowheader").allTextContents()).map((label) =>
    Number(label.trim().replace(/^v/, "")),
  );
  const latest = versions.getByRole("row", {
    name: new RegExp(`\\bv${String(Math.max(...numbers))}\\b`),
  });
  await expect(latest).toBeVisible();
  const activate = latest.getByRole("button", { name: /^Activer/ });
  if ((await activate.count()) > 0) {
    await activate.click();
    const confirmation = page.getByRole("dialog", { name: /^Activer la version \d+ de KO \?$/ });
    await confirmation.getByRole("button", { name: "Activer" }).click();
    await expect(confirmation).toBeHidden();
  }
  await expect(latest).toContainText("Active");
  return latest;
}

/**
 * Prédiction de tendance de bout en bout (IA-PRD-01, XAI-*, ADM-07, UI-09) : l'administrateur
 * entraîne et active une version ; un trader lit la prévision expliquée de KO et la garde ; il la
 * rouvre dans « Mes analyses » ; l'entraînement est inscrit au journal d'audit.
 */
test.describe("prédiction de tendance sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("entraînée, activée, expliquée, gardée et tracée", async ({ page, browser }, testInfo) => {
    test.setTimeout(TRAINING_TIMEOUT_MS + 3 * 60_000);
    const consoleProblems = collectConsoleProblems(page);

    await signIn(page, "admin@floorlight.test");
    await trainModel(page);
    const latest = await activateLatestVersion(page);
    await latest.getByRole("button", { name: /^Détails/ }).click();
    const detail = page.getByRole("dialog", { name: /^KO · version \d+$/ });
    await expect(detail.getByRole("table", { name: /Mesures hors échantillon/ })).toContainText(
      "Référence",
    );
    await expect(detail).toContainText("Retenu");
    await expect(detail).toContainText(/exécution MLflow \w+/);
    await page.screenshot({ path: testInfo.outputPath("modeles-ia-detail.png"), fullPage: true });
    await page.keyboard.press("Escape");

    // L'entraînement est dans le journal d'audit, livré par le worker d'ai-service
    await page.goto("/admin/audit-log");
    const journal = page.getByRole("table", { name: "Journal d'audit" });
    const search = page.getByLabel("Rechercher", { exact: true });
    await expect
      .poll(
        async () => {
          await search.fill("Modèle d'IA entraîné");
          await journal.getByRole("row").nth(1).waitFor();
          const count = await journal
            .getByRole("row")
            .filter({ hasText: "Modèle d'IA entraîné" })
            .count();
          if (count === 0) {
            await page.reload();
          }
          return count;
        },
        { timeout: AUDIT_TIMEOUT_MS, intervals: [AUDIT_POLL_INTERVAL_MS] },
      )
      .toBeGreaterThan(0);
    expect(consoleProblems).toEqual([]);

    // Un trader, dans une autre session : la prévision expliquée de KO, gardée dans ses analyses
    const traderContext = await browser.newContext();
    const trader = await traderContext.newPage();
    const traderProblems = collectConsoleProblems(trader);
    await signIn(trader, "trader@floorlight.test");
    await trader.goto(`/markets/${SYMBOL}?onglet=prediction`);
    const card = trader.getByRole("region", { name: "Tendance prévue par l'IA" });
    await expect(card.getByText(/^(Hausse prévue|Baisse prévue|Pas de sens net)$/)).toBeVisible({
      timeout: 60_000,
    });
    // L'intervalle porte sa couverture mesurée, puis sa cible (AUD-18)
    await expect(card).toContainText(/Intervalle : juste \d+ fois sur 100 \(objectif 80\)/);
    await expect(card).toContainText("Référence naïve");
    await expect(card.getByRole("note")).toHaveText(
      "Simulation éducative — pas un conseil en investissement.",
    );
    await expect(
      card.getByRole("list", { name: "Contribution de chaque variable à cette prédiction" }),
    ).toBeVisible();
    await card.getByRole("radio", { name: "Le modèle en général" }).click();
    await expect(
      card.getByRole("list", { name: "Importance moyenne de chaque variable pour le modèle" }),
    ).toBeVisible();
    const axe = await analyzeAccessibility(trader);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await trader.screenshot({ path: testInfo.outputPath("fiche-prediction.png"), fullPage: true });
    await card.getByRole("button", { name: "Garder dans Mes analyses" }).click();
    await expect(trader.getByText("Prédiction gardée", { exact: true })).toBeVisible();

    await trader.goto("/my-analyses");
    // « Mes analyses » range chaque type dans son onglet (EXT-29, lot 5)
    await trader.getByRole("tab", { name: "Prédictions" }).click();
    const kept = trader.getByRole("table", { name: "Mes prédictions gardées" });
    await kept
      .getByRole("button", { name: `Rouvrir la prédiction de ${SYMBOL}` })
      .first()
      .click();
    const reopened = trader.getByRole("dialog", { name: `Prédiction gardée : ${SYMBOL}` });
    await expect(reopened.getByRole("note")).toHaveText(
      "Simulation éducative — pas un conseil en investissement.",
    );
    expect(traderProblems).toEqual([]);
    await traderContext.close();
  });
});
