import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/**
 * Les places du monde (EXT-24 à EXT-26, EXT-66) sur la plateforme réelle : au public, seulement les
 * places qui ont des données, chacune avec sa fiche ; le registre complet, places sans données
 * comprises, dans l'administration ; la recherche Ctrl+K.
 */
/** Le plus petit téléphone encore courant (iPhone SE de première génération). */
const SMALLEST_PHONE_WIDTH = 320;

test.describe("places du monde sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un visiteur parcourt les places qui ont des données et ouvre Sydney ; Amman reste à l'administration", async ({
    page,
  }) => {
    const consoleProblems = collectConsoleProblems(page);
    await page.goto("/markets/places");

    const table = page.getByRole("table", { name: "Places boursières du monde" });
    // Au public, seulement les places qui ont des données (EXT-66) : 62 le 10/11/2026, sur 164
    await expect(page.getByRole("heading", { name: /^\d+ places$/ })).toBeVisible();
    await page.getByLabel("Rechercher une place").fill("jordanie");
    await expect(page.getByText("Aucune place ne correspond")).toBeVisible();
    await page.getByLabel("Rechercher une place").fill("australie");
    await table.getByRole("link", { name: "Australian Securities Exchange" }).click();

    await expect(page).toHaveURL(/\/markets\/places\/XASX$/);
    await expect(page.getByRole("link", { name: "S&P/ASX 200" })).toHaveAttribute(
      "href",
      "/markets/AXJO",
    );
    await expect(page.getByRole("list", { name: "Séances de la semaine" })).toContainText("10:00");

    expect((await analyzeAccessibility(page)).violations).toEqual([]);
    expect(consoleProblems).toEqual([]);
  });

  test("la liste des places ne déborde pas sur le côté, même à 320 px (AUD-27)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: SMALLEST_PHONE_WIDTH, height: 800 });
    await page.goto("/markets/places");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });

  test("l'administration garde le registre complet, places sans données comprises (EXT-66)", async ({
    page,
  }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");
    await page.goto("/admin/market-data");
    await page.getByRole("tab", { name: "Registre des places" }).click();

    const registry = page.getByRole("table", { name: "Registre des places" });
    await expect(page.getByText(/^\d+ places au registre, dont \d+ au public\.$/)).toBeVisible();
    // Le registre se lit par pages de 25, dans l'ordre d'import : on avance jusqu'à Amman
    const amman = registry.getByRole("row").filter({ hasText: "Amman Stock Exchange" });
    const next = page.getByRole("button", { name: "Page suivante" });
    while ((await amman.count()) === 0 && (await next.isEnabled())) {
      await next.click();
    }
    await expect(amman).toContainText("Horaires non connus");
    await expect(amman.getByRole("cell", { name: "Non", exact: true })).toBeVisible();
    expect((await analyzeAccessibility(page)).violations).toEqual([]);
    expect(consoleProblems).toEqual([]);
  });

  test("la recherche Ctrl+K trouve une place par son pays", async ({ page }) => {
    // La recherche est dans la barre du haut du simulateur : il faut être connecté
    await signIn(page, "trader@floorlight.test");
    await page.goto("/markets/places");
    await expect(page.getByRole("button", { name: /Rechercher dans Floorlight/ })).toBeVisible();
    await page.keyboard.press("Control+K");
    await page.getByRole("combobox").fill("nouvelle-zélande");

    // Le nom de la place, sans sa forme juridique (« NZX Limited » avant la migration 0055, EXT-241)
    await page.getByRole("option", { name: /NZX \(Nouvelle-Zélande\)/ }).click();

    await expect(page).toHaveURL(/\/markets\/places\/XNZE$/);
  });
});
