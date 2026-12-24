import { type Browser, expect, type Page, test } from "@playwright/test";

import {
  collectConsoleProblems,
  isAgainstRunningStack,
  signIn,
  signInAsNewClient,
} from "./session";

/** Une page neuve, sans la session d'un autre compte. */
async function freshPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  return context.newPage();
}

async function openStructuring(page: Page) {
  await page
    .getByRole("navigation", { name: "Navigation principale" })
    .getByRole("link", { name: "Structuration" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Structuration" })).toBeVisible();
}

/**
 * La structuration sur la plateforme réelle (EXT-145, EXT-146) : l'analyste construit un
 * portefeuille modèle (Apple 60 %, Microsoft 40 %), market-engine le mesure, l'analyste le publie
 * et propose une politique ; l'administration la valide ; un client voit le modèle publié et
 * adopte la politique pour son portefeuille, sans qu'aucun ordre soit passé.
 */
test.describe("structuration sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("l'analyste construit et publie, l'administration valide, le client adopte", async ({
    browser,
  }) => {
    const stamp = String(Date.now());
    const modelName = `Modèle ${stamp}`;
    const policyName = `Politique ${stamp}`;

    const analyst = await freshPage(browser);
    const analystProblems = collectConsoleProblems(analyst);
    await signIn(analyst, "analyste@floorlight.test");
    await openStructuring(analyst);
    // La construction est un onglet (EXT-236) : le bouton des portefeuilles y mène
    await analyst.getByRole("button", { name: "Construire un modèle" }).click();
    const dialog = analyst.getByRole("region", { name: "Paramètres du modèle" });
    await dialog.getByLabel("Nom").fill(modelName);
    await dialog.getByLabel("Symbole 1").fill("AAPL");
    await dialog.getByLabel("Part 1 (%)").fill("60");
    await dialog.getByLabel("Symbole 2").fill("MSFT");
    await dialog.getByLabel("Part 2 (%)").fill("40");
    await dialog.getByRole("button", { name: "Construire le modèle" }).click();
    // Enregistré, le modèle ramène à l'onglet des portefeuilles modèles
    await expect(dialog).toBeHidden();
    const comparison = analyst.getByRole("region", { name: "Comparaison des modèles" });
    await comparison.getByRole("button", { name: modelName }).click();
    await expect(comparison.getByRole("row", { name: new RegExp(modelName) })).toContainText("%", {
      timeout: 30_000,
    });
    await analyst.getByRole("button", { name: "Publier" }).click();
    await expect(analyst.getByRole("button", { name: "Retirer la publication" })).toBeVisible();

    await analyst.getByRole("tab", { name: "Politiques" }).click();
    await analyst.getByRole("button", { name: "Proposer une politique" }).click();
    const policyDialog = analyst.getByRole("dialog");
    await policyDialog.getByLabel("Nom").fill(policyName);
    await policyDialog.getByRole("button", { name: "Proposer la politique" }).click();
    await expect(policyDialog).toBeHidden();
    await expect(analyst.getByText(policyName)).toBeVisible();
    expect(analystProblems).toEqual([]);

    const admin = await freshPage(browser);
    await signIn(admin, "admin@floorlight.test");
    await openStructuring(admin);
    await admin.getByRole("tab", { name: "Politiques" }).click();
    const proposed = admin.getByRole("region", { name: policyName });
    await proposed.getByRole("button", { name: "Valider" }).click();
    await expect(proposed.getByText("Validée")).toBeVisible();

    const client = await freshPage(browser);
    const clientProblems = collectConsoleProblems(client);
    await signInAsNewClient(client, "structuration");
    await client.goto("/portfolios");
    await client.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = client.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Politique");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(client.getByRole("heading", { level: 1, name: "Politique" })).toBeVisible();
    await openStructuring(client);
    // Le tableau comparatif n'existe qu'à partir de deux modèles : seul, le modèle est ouvert
    await expect(
      client
        .getByRole("button", { name: modelName })
        .or(client.getByRole("heading", { name: modelName }))
        .first(),
    ).toBeVisible();
    await expect(client.getByRole("button", { name: "Construire un modèle" })).toHaveCount(0);
    await client.getByRole("tab", { name: "Politiques" }).click();
    const approved = client.getByRole("region", { name: policyName });
    await approved.getByRole("button", { name: "Adopter" }).click();
    await expect(approved.getByText("Politique adoptée")).toBeVisible();
    expect(clientProblems).toEqual([]);
  });

  test("l'analyste lit un modèle en paramètres et anneau, la méthode, puis un produit validé (EXT-235)", async ({
    page,
  }) => {
    const consoleProblems = collectConsoleProblems(page);
    const modelName = `Anneau ${String(Date.now())}`;
    await signIn(page, "analyste@floorlight.test");
    await openStructuring(page);
    // La construction est un onglet (EXT-236) : le bouton des portefeuilles y mène
    await page.getByRole("button", { name: "Construire un modèle" }).click();
    const dialog = page.getByRole("region", { name: "Paramètres du modèle" });
    await dialog.getByLabel("Nom").fill(modelName);
    await dialog.getByLabel("Symbole 1").fill("AAPL");
    await dialog.getByLabel("Part 1 (%)").fill("70");
    await dialog.getByLabel("Symbole 2").fill("MSFT");
    await dialog.getByLabel("Part 2 (%)").fill("30");
    await dialog.getByRole("button", { name: "Construire le modèle" }).click();
    await page
      .getByRole("region", { name: "Comparaison des modèles" })
      .getByRole("button", { name: modelName })
      .click();

    // À gauche, le résumé du risque ; à droite, l'anneau par instrument et ses parts à 100 %
    await expect(page.getByLabel("Résumé du risque")).toContainText("VaR 95 % à 1 jour");
    await page.getByRole("radio", { name: "Instrument" }).click();
    const ring = page.getByRole("img", { name: /^Répartition par instrument, en anneau/ });
    await expect(ring).toContainText(/100,0\s%/);
    await expect(page.getByRole("list", { name: "Légende" })).toContainText(/70,0\s%/);

    // La méthode et ses fiches de formules
    await page.getByRole("tab", { name: "Méthode" }).click();
    await expect(page.getByRole("region", { name: "Méthode et formules" })).toContainText(
      "F-OPT-06",
    );

    // Un produit structuré : paramètres à gauche, le vrai résultat des contrôles à droite
    await page.getByRole("tab", { name: "Produits structurés" }).click();
    await page.getByRole("button", { name: "Valoriser" }).click();
    await expect(page.getByText("Paramètres validés par le serveur")).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole("list", { name: "Décomposition du produit" })).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });
});
