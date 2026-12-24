import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import {
  collectConsoleProblems,
  isAgainstRunningStack,
  signIn,
  signInAsNewClient,
} from "./session";

/** Le temps d'un entraînement réel, sur la plateforme démarrée, machine chargée comprise. */
const TRAINING_TIMEOUT_MS = 3 * 60_000;

const AGREEMENT = /Vous êtes d'accord avec 1 décision sur 1 jugée/;

/**
 * L'agent de trading sur la plateforme réelle (IA-AGT-01 à 04) : un client l'entraîne, lit ses
 * décisions sur une année jamais vue, en juge une, et le retrouve dans « Mes analyses ».
 */
test.describe("agent de trading sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("de l'entraînement à l'avis sur une décision", async ({ page }) => {
    test.setTimeout(test.info().timeout + TRAINING_TIMEOUT_MS);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "agent");
    await page.goto("/ai-agent");
    await page.getByRole("tab", { name: "Entraînements" }).click();
    await expect(page.getByText("Pas encore d'entraînement")).toBeVisible();

    await page.getByRole("tab", { name: "Configuration" }).click();
    await page.getByRole("button", { name: "Entraîner", exact: true }).click();
    await page.getByRole("tab", { name: "Entraînements" }).click();
    // L'agent face à ses deux références, sur une année qu'il n'a jamais vue
    await expect(page.getByText(/une période qu'il n'a jamais vue/)).toBeVisible({
      timeout: TRAINING_TIMEOUT_MS,
    });
    await expect(page.getByText(/L'agent fait (mieux|moins bien) que/)).toBeVisible();
    await expect(page.getByRole("note").filter({ hasText: "pas un conseil" })).toBeVisible();

    await page.getByRole("tab", { name: "Décisions expliquées" }).click();
    const journal = page.getByRole("table", { name: "Journal des décisions de l'agent" });
    await expect(journal).toBeVisible();

    // La dernière décision s'explique, et SHAP s'additionne jusqu'à la confiance
    await expect(page.getByRole("heading", { name: /^Pourquoi « / })).toBeVisible();
    await expect(page.getByText(/valeur de base/)).toBeVisible();
    await page.getByRole("radio", { name: "Le modèle en général" }).click();
    await expect(page.getByText(/Importance des variables/)).toBeVisible();

    // Une décision se juge, et l'avis reste
    await page.getByRole("radio", { name: "Toutes les séances" }).click();
    await journal
      .getByRole("button", { name: /^D'accord avec la décision/ })
      .first()
      .click();
    await expect(page.getByText(AGREEMENT)).toBeVisible();
    await page.reload();
    await expect(page.getByText(AGREEMENT)).toBeVisible();

    await page.goto("/my-analyses");
    // « Mes analyses » range chaque type dans son onglet (EXT-29, lot 5)
    await page.getByRole("tab", { name: "Agent" }).click();
    await page
      .getByRole("table", { name: "Mes entraînements de l'agent" })
      .getByRole("link", { name: "KO" })
      .click();
    await expect(page).toHaveURL(/\/ai-agent\?run=/);
    await expect(page.getByRole("region", { name: "Performance comparée" })).toBeVisible();
    await page.getByRole("tab", { name: "Décisions expliquées" }).click();
    await expect(journal).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });

  test("un trader rouvre son entraînement : cours et décisions, verdict, suivi et fiche du modèle (EXT-233)", async ({
    page,
  }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "trader@floorlight.test");
    await page.goto("/ai-agent");

    // À gauche, les entraînements ; l'ouvert est marqué comme la page courante
    const runs = page.getByRole("navigation", { name: "Entraînements de l'agent" });
    await expect(runs.getByRole("link").first()).toBeVisible();
    await expect(runs.locator("[aria-current='page']")).toHaveCount(1);
    // Le suivi face aux références, le verdict en mots, puis la fiche du modèle et ses limites
    await page.getByText("Rendement et baisse maximale", { exact: true }).click();
    await expect(
      page.getByRole("list", { name: "Rendement de l'agent et de ses références" }),
    ).toBeVisible();
    await expect(
      page.getByText(/^(Bat ses références|Ne bat pas sa référence) sur le test$/),
    ).toBeVisible();
    await expect(
      page.getByRole("note").filter({ hasText: "pas un conseil en investissement" }),
    ).toBeVisible();
    await page.getByText("Méthode et configuration du modèle", { exact: true }).click();
    await page.getByText("Explicabilité et limites du modèle", { exact: true }).click();
    await expect(page.getByRole("region", { name: "Fiche du modèle" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Ses limites" })).toBeVisible();
    const runsAccessibility = await analyzeAccessibility(page);
    expect(
      runsAccessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length })),
    ).toEqual([]);

    // Dans « Décisions expliquées » : le cours de la période de test, ses décisions et le journal
    await page.getByRole("tab", { name: "Décisions expliquées" }).click();
    const chart = page.getByRole("region", { name: "Cours et décisions" });
    await expect(chart).toContainText(/changements? de position/);
    await expect(chart.getByRole("list", { name: "Sources des données" })).toBeVisible();
    await page.getByRole("radio", { name: "Toutes les séances" }).click();
    await expect(
      page.getByRole("table", { name: "Journal des décisions de l'agent" }),
    ).toBeVisible();

    const accessibility = await analyzeAccessibility(page);
    expect(accessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    expect(consoleProblems).toEqual([]);
  });

  test("un entraînement sans connexion est refusé par le serveur", async ({ request }) => {
    const refused = await request.post("/api/v1/ai/agent-runs", {
      data: { symbol: "KO", algorithm: "PPO" },
    });

    expect(refused.status()).toBe(401);
  });
});
