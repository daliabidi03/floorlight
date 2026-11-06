import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

const ANALYST_EMAIL = "analyste@floorlight.test";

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
});
