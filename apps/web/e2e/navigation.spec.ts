import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { INTERFACE_STRUCTURE_ONLY, isAgainstRunningStack, openAdminSession } from "./session";

test("la page d'accueil présente Floorlight et l'avertissement", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/Floorlight/);
  await expect(page.getByRole("heading", { level: 1, name: "Floorlight" })).toBeVisible();
  await expect(page.getByRole("note")).toContainText("aucun conseil en investissement");
});

test("on parcourt l'application au clavier : lien d'évitement puis barre latérale", async ({
  page,
}) => {
  test.skip(isAgainstRunningStack, INTERFACE_STRUCTURE_ONLY);
  await openAdminSession(page);
  await page.goto("/dashboard");
  // La session est vérifiée au chargement : on attend l'écran, comme un utilisateur
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "Aller au contenu" });
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();

  const marketsLink = page
    .getByRole("navigation", { name: "Navigation principale" })
    .getByRole("link", { name: "Marchés" });
  await marketsLink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/markets$/);
  await expect(page.getByRole("heading", { level: 1, name: "Marchés" })).toBeVisible();
});

test("la barre latérale se replie et reste repliée après rechargement", async ({ page }) => {
  test.skip(isAgainstRunningStack, INTERFACE_STRUCTURE_ONLY);
  await openAdminSession(page);
  await page.goto("/dashboard");
  const sidebar = page.getByRole("navigation", { name: "Navigation principale" });
  const widthBefore = (await sidebar.boundingBox())?.width ?? 0;

  await page.getByRole("button", { name: "Replier la barre latérale" }).click();
  await expect(page.getByRole("button", { name: "Déplier la barre latérale" })).toBeVisible();
  await page.reload();

  await expect(page.getByRole("button", { name: "Déplier la barre latérale" })).toBeVisible();
  const widthAfter = (await sidebar.boundingBox())?.width ?? 0;
  expect(widthBefore).toBe(240);
  expect(widthAfter).toBe(72);
});

test("le thème suit le système, puis le choix fait par le bouton, mémorisé (NFR-04)", async ({
  page,
}) => {
  test.skip(isAgainstRunningStack, INTERFACE_STRUCTURE_ONLY);
  await page.emulateMedia({ colorScheme: "light" });
  await openAdminSession(page);
  await page.goto("/dashboard");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.getByRole("button", { name: "Passer au thème sombre" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Passer au thème clair" })).toBeVisible();
  // Plus de panneau de préférences, ni de Mode Pro, ni de palette daltonien
  await expect(page.getByRole("button", { name: "Préférences d'affichage" })).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-mode", /.+/);
  await expect(page.locator("html")).not.toHaveAttribute("data-palette", /.+/);
});

test("le cadre de l'application respecte WCAG 2.2 AA", async ({ page }) => {
  test.skip(isAgainstRunningStack, INTERFACE_STRUCTURE_ONLY);
  await openAdminSession(page);
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

  expect(results.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
});

test("une adresse inconnue affiche une page claire", async ({ page }) => {
  await page.goto("/nulle-part");

  await expect(page.getByText("Cette page n'existe pas")).toBeVisible();
});
