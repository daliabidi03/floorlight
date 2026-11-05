import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import {
  ADMIN_ACCOUNT,
  INTERFACE_STRUCTURE_ONLY,
  isAgainstRunningStack,
  openAdminSession,
} from "./session";

test("la page d'accueil présente Floorlight et l'avertissement", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/Floorlight/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Voyez clair dans les marchés." }),
  ).toBeVisible();
  // L'avertissement est dans le pied de page de l'accueil (NFR-10, ADR-033 D8)
  await expect(page.getByRole("contentinfo")).toContainText("aucun conseil en investissement");
});

test(
  "une fois connecté, le bandeau dit d'où viennent les prix",
  ADMIN_ACCOUNT,
  async ({ page }) => {
    // Le mode vient du vrai moteur de marché ; l'interface seule ne le simule pas (texte neutre)
    test.skip(
      !isAgainstRunningStack,
      "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.",
    );
    await openAdminSession(page);
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Selon le mode du moteur : réels de sources publiques, simulés, ou historiques rejoués (NFR-10)
    await expect(page.getByRole("note")).toHaveText(
      /^Prix (réels de sources publiques, en direct ou différés|simulés|historiques rejoués).* · argent virtuel · aucun conseil en investissement$/,
      // Le texte visible : la variante courte du téléphone est cachée sur grand écran
      { useInnerText: true },
    );
  },
);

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

  const results = await analyzeAccessibility(page);

  expect(results.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
});

test("une adresse inconnue affiche une page claire", async ({ page }) => {
  await page.goto("/nulle-part");

  await expect(page.getByText("Cette page n'existe pas")).toBeVisible();
});
