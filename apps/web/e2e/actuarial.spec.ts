import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

const ANALYST_EMAIL = "analyste@floorlight.test";
const TRAINING_TIMEOUT_MS = 60_000;

/** Actuariat sur la plateforme réelle (ACT-00 à ACT-04) : du produit à la provision. */
test.describe("actuariat sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("créer un produit, le modifier, l'archiver", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, ANALYST_EMAIL);
    await page.goto("/actuarial");

    await expect(page.getByRole("link", { name: /freMTPL2/ })).toBeVisible();
    const name = `Auto ${String(Date.now())}`;
    await page.getByRole("button", { name: "Créer un produit" }).first().click();
    const editor = page.getByRole("dialog", { name: "Créer un produit" });
    await editor.getByLabel("Nom du produit").fill(name);
    await editor.getByLabel("Franchise").fill("150");
    await editor.getByRole("button", { name: "Enregistrer le produit" }).click();
    await expect(editor).toBeHidden();

    const products = page.getByRole("table", { name: "Mes produits d'assurance" });
    await expect(products).toContainText(name);
    await expect(products).toContainText(/150,00\sEUR/);

    await page.getByRole("button", { name: `Modifier ${name}` }).click();
    const changed = page.getByRole("dialog", { name: `Modifier ${name}` });
    await changed.getByLabel("Plafond").fill("50000");
    await changed.getByRole("button", { name: "Enregistrer le produit" }).click();
    await expect(changed).toBeHidden();
    await expect(products).toContainText(/50\s000,00\sEUR/);

    await page.getByRole("button", { name: `Archiver ${name}` }).click();
    await expect(page.getByRole("button", { name: `Réactiver ${name}` })).toBeVisible();

    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    expect(consoleProblems).toEqual([]);
  });

  test("tarifer : entraîner, comparer, calculer une prime expliquée", async ({ page }) => {
    test.setTimeout(test.info().timeout + TRAINING_TIMEOUT_MS);
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, ANALYST_EMAIL);
    await page.goto("/actuarial");

    const productName = `Auto tiers ${String(Date.now())}`;
    await page.getByRole("button", { name: "Créer un produit" }).first().click();
    const editor = page.getByRole("dialog", { name: "Créer un produit" });
    await editor.getByLabel("Nom du produit").fill(productName);
    await editor.getByRole("button", { name: "Enregistrer le produit" }).click();
    await expect(editor).toBeHidden();

    await page.getByRole("tab", { name: "Tarification" }).click();
    const modelName = `Tarif ${String(Date.now())}`;
    await page.getByLabel("Nom du tarif").fill(modelName);
    await page.getByRole("button", { name: "Entraîner le tarif" }).click();
    await expect(page.getByText("Tarif entraîné")).toBeVisible({ timeout: TRAINING_TIMEOUT_MS });

    const comparison = page.getByRole("table", { name: "Comparaison des tarifs" });
    await expect(comparison).toContainText(modelName);
    await expect(page.getByText(/bat la prime unique/)).toBeVisible();

    await page.getByLabel("Tarif", { exact: true }).selectOption({ label: modelName });
    await page.getByLabel("Produit", { exact: true }).selectOption({ label: productName });
    await page.getByRole("button", { name: "Calculer la prime" }).click();
    await expect(page.getByRole("heading", { name: /Prime commerciale/ })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/Simulation éducative/)).toBeVisible();
    await expect(page.getByText(/de la moyenne du portefeuille/)).toBeVisible();

    await page.getByRole("tab", { name: "Marges" }).click();
    await page.getByLabel("Tarif mesuré").selectOption({ label: modelName });
    await page.getByLabel("Produit mesuré").selectOption({ label: productName });
    await expect(page.getByText(/Le tarif prévoit 70,0\s% de sinistres/)).toBeVisible({
      timeout: 15_000,
    });
    await page.getByLabel("Découper par").selectOption("DRIVER_AGE");
    await expect(page.getByRole("list", { name: /Sinistres observés par âge/ })).toContainText(
      "18-25",
    );

    await page.getByRole("tab", { name: "Produits" }).click();
    await page.getByRole("button", { name: `Archiver ${productName}` }).click();
    await expect(page.getByRole("button", { name: `Réactiver ${productName}` })).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });

  test("sinistralité : entraîner, vérifier, expliquer un contrat", async ({ page }) => {
    test.setTimeout(test.info().timeout + TRAINING_TIMEOUT_MS);
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, ANALYST_EMAIL);
    await page.goto("/actuarial");
    await page.getByRole("tab", { name: "Sinistralité" }).click();

    const name = `Sinistres ${String(Date.now())}`;
    await page.getByLabel("Nom du modèle").fill(name);
    await page.getByRole("button", { name: "Entraîner le modèle" }).click();
    await expect(page.getByText("Modèle entraîné")).toBeVisible({ timeout: TRAINING_TIMEOUT_MS });

    const comparison = page.getByRole("table", { name: "Comparaison des modèles de sinistralité" });
    await expect(comparison).toContainText(name);
    await expect(page.getByText(/bat la probabilité unique/)).toBeVisible();

    await page.getByLabel("Modèle", { exact: true }).selectOption({ label: name });
    await page.getByRole("button", { name: "Calculer la probabilité" }).click();
    await expect(page.getByRole("heading", { name: /au moins un sinistre en un an/ })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/points (au-dessus|en dessous) de la moyenne/)).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });

  test("provisionner : les méthodes côte à côte, puis Mes analyses", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, ANALYST_EMAIL);
    await page.goto("/actuarial");
    await page.getByRole("tab", { name: "Provisions" }).click();

    await page.getByLabel("Triangle", { exact: true }).selectOption("RAA");
    await page.getByRole("button", { name: "Calculer la provision" }).click();
    await expect(page.getByText(/Chain-Ladder provisionne 52\s135/).first()).toBeVisible({
      timeout: TRAINING_TIMEOUT_MS,
    });
    await expect(
      page.getByRole("table", { name: "Rétro-test sur la dernière diagonale" }),
    ).toContainText("Bornhuetter-Ferguson");

    await page.goto("/my-analyses");
    // « Mes analyses » range chaque type dans son onglet (EXT-29, lot 5)
    await page.getByRole("tab", { name: "Actuariat" }).click();
    const studies = page.getByRole("table", { name: "Mes études actuarielles" });
    await expect(studies).toContainText("Provisionnement");
    await studies.getByRole("link", { name: "Responsabilité civile américaine" }).first().click();
    await expect(page.getByText(/Chain-Ladder provisionne 52\s135/).first()).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });

  test("simuler la ruine d'un produit", async ({ page }) => {
    test.setTimeout(test.info().timeout + TRAINING_TIMEOUT_MS);
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, ANALYST_EMAIL);
    await page.goto("/actuarial");

    const productName = `Auto ruine ${String(Date.now())}`;
    await page.getByRole("button", { name: "Créer un produit" }).first().click();
    const editor = page.getByRole("dialog", { name: "Créer un produit" });
    await editor.getByLabel("Nom du produit").fill(productName);
    await editor.getByLabel("Franchise").fill("150");
    await editor.getByRole("button", { name: "Enregistrer le produit" }).click();
    await expect(editor).toBeHidden();

    await page.getByRole("tab", { name: "Risques" }).click();
    await page.getByLabel("Produit simulé").selectOption({ label: productName });
    await page.getByRole("button", { name: "Lancer la simulation" }).click();
    await expect(page.getByRole("heading", { name: /Probabilité de ruine/ }).first()).toBeVisible({
      timeout: TRAINING_TIMEOUT_MS,
    });
    await expect(page.getByRole("table", { name: "Capital en fin d'année" })).toBeAttached();
    await expect(page.getByText("Simulé").first()).toBeVisible();

    await page.getByRole("tab", { name: "Produits" }).click();
    await page.getByRole("button", { name: `Archiver ${productName}` }).click();
    await expect(page.getByRole("button", { name: `Réactiver ${productName}` })).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });
});
