import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/**
 * Toutes les places du monde (EXT-24 à EXT-26) sur la plateforme réelle : la liste importée des
 * sources officielles, une fiche avec ses horaires, une fiche qui avoue ne pas les connaître, et la
 * recherche Ctrl+K.
 */
test.describe("places du monde sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un visiteur parcourt les places, ouvre Sydney puis Amman", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await page.goto("/markets/places");

    const table = page.getByRole("table", { name: "Places boursières du monde" });
    await expect(page.getByRole("heading", { name: "115 places" })).toBeVisible();
    await page.getByLabel("Rechercher une place").fill("australie");
    await table.getByRole("link", { name: "Australian Securities Exchange" }).click();

    await expect(page).toHaveURL(/\/markets\/places\/XASX$/);
    await expect(page.getByRole("link", { name: "S&P/ASX 200" })).toHaveAttribute(
      "href",
      "/markets/AXJO",
    );
    await expect(page.getByRole("list", { name: "Séances de la semaine" })).toContainText("10:00");

    await page.goto("/markets/places/XAMM");
    await expect(page.getByText("Horaires non connus")).toBeVisible();
    await expect(page.getByText(/ne devine pas l'état de cette place/)).toBeVisible();
    await expect(page.getByRole("link", { name: /Ouvrir le site officiel/ })).toHaveAttribute(
      "href",
      /exchange\.jo/,
    );
    expect((await analyzeAccessibility(page)).violations).toEqual([]);
    expect(consoleProblems).toEqual([]);
  });

  test("la recherche Ctrl+K trouve une place par son pays", async ({ page }) => {
    // La recherche est dans la barre du haut du simulateur : il faut être connecté
    await signIn(page, "trader@floorlight.test");
    await page.goto("/markets/places");
    await expect(page.getByRole("button", { name: /Rechercher un actif/ })).toBeVisible();
    await page.keyboard.press("Control+K");
    await page.getByRole("combobox").fill("nouvelle-zélande");

    await page.getByRole("option", { name: /NZX Limited/ }).click();

    await expect(page).toHaveURL(/\/markets\/places\/XNZE$/);
  });
});
