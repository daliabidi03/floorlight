import { expect, type Page, test } from "@playwright/test";

import { mockHome } from "./interface-home";
import {
  collectConsoleProblems,
  isAgainstRunningStack,
  mockGlossary,
  openAdminSession,
  signIn,
} from "./session";

type Theme = "dark" | "light";

/**
 * Relève chaque thème posé sur <html>, dès le premier octet de la page : un thème qui n'est pas le
 * bon, même un instant, serait un éclair visible.
 */
async function watchThemes(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { floorlightThemes: seen });
    // <html> n'existe pas encore quand ce script tourne : on observe le document entier
    new MutationObserver((changes) => {
      for (const change of changes) {
        if (change.target === document.documentElement) {
          seen.push(document.documentElement.dataset.theme ?? "");
        }
      }
    }).observe(document, { attributes: true, subtree: true, attributeFilter: ["data-theme"] });
  });
}

async function themesSeen(page: Page): Promise<string[]> {
  return page.evaluate(
    () => (window as unknown as { floorlightThemes?: string[] }).floorlightThemes ?? [],
  );
}

/** Oublie les thèmes relevés jusqu'ici : la suite ne doit plus en voir d'autre. */
async function forgetThemesSeen(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as { floorlightThemes?: string[] }).floorlightThemes?.splice(0);
  });
}

/** Le thème est le bon maintenant, et aucun autre n'a été posé depuis l'ouverture de la page. */
async function expectOnlyTheme(page: Page, theme: Theme, where: string): Promise<void> {
  await expect(page.locator("html"), where).toHaveAttribute("data-theme", theme);
  expect(
    [...new Set(await themesSeen(page))].filter((seen) => seen !== theme),
    where,
  ).toEqual([]);
}

async function chooseTheme(page: Page, theme: Theme): Promise<void> {
  const html = page.locator("html");
  if ((await html.getAttribute("data-theme")) !== theme) {
    await page
      .getByRole("button", { name: /Passer au thème/ })
      .first()
      .click();
  }
  await expect(html).toHaveAttribute("data-theme", theme);
}

/** Visite dans l'application : un lien de la navigation, sans recharger la page. */
async function followNavigation(page: Page, navigation: string, link: string): Promise<void> {
  await page
    .getByRole("navigation", { name: navigation })
    .getByRole("link", { name: link, exact: true })
    .first()
    .click();
}

/**
 * EXT-46 (09/11/2026) : le thème choisi ne revient plus en arrière d'une page à l'autre. Le cadre de
 * l'application, remonté entre une page réservée aux comptes et une page ouverte aux visiteurs,
 * réappliquait le profil gardé en cache d'avant le choix.
 */
test.describe("thème mémorisé sur toutes les routes", () => {
  test("visiteur : le thème choisi tient sur chaque page publique, rechargée ou non", async ({
    browser,
  }) => {
    const context = await browser.newContext({ colorScheme: "light" });
    const page = await context.newPage();
    if (!isAgainstRunningStack) {
      await mockHome(page);
      await mockGlossary(page);
    }
    await watchThemes(page);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await chooseTheme(page, "dark");

    await followNavigation(page, "Navigation du site", "Marchés");
    await expect(page).toHaveURL(/\/markets/);
    await expect(page.locator("html"), "Marchés, sans rechargement").toHaveAttribute(
      "data-theme",
      "dark",
    );
    for (const path of [
      "/",
      "/discover",
      "/markets",
      "/markets/places",
      "/learn",
      "/sources",
      "/about",
      "/login",
      "/register",
    ]) {
      await page.goto(path);
      await expectOnlyTheme(page, "dark", `${path}, rechargée`);
    }
    await context.close();
  });

  test("compte connecté : le thème choisi tient sur les pages client, publiques et d'administration", async ({
    browser,
  }) => {
    const context = await browser.newContext({ colorScheme: "light" });
    const page = await context.newPage();
    const consoleProblems = collectConsoleProblems(page);
    await watchThemes(page);
    await openAdminSession(page);
    if (!isAgainstRunningStack) {
      await page.goto("/dashboard");
    }
    await expect(page.getByRole("navigation", { name: "Navigation principale" })).toBeVisible();
    const html = page.locator("html");
    const start = (await html.getAttribute("data-theme")) as Theme;
    const chosen: Theme = start === "dark" ? "light" : "dark";
    const savedTheme = () =>
      page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/v1/me/preferences") &&
          response.request().method() === "PUT",
      );
    // Le profil a d'abord un thème enregistré, relu au chargement et gardé en cache : c'est lui
    // qui revenait après un changement de cadre
    let saved = savedTheme();
    await chooseTheme(page, chosen);
    await saved;
    saved = savedTheme();
    await chooseTheme(page, start);
    expect((await saved).status()).toBe(200);
    await page.reload();
    await expect(page.getByRole("navigation", { name: "Navigation principale" })).toBeVisible();
    await expect(html).toHaveAttribute("data-theme", start);
    saved = savedTheme();
    await chooseTheme(page, chosen);
    expect((await saved).status()).toBe(200);
    await forgetThemesSeen(page);

    // Pages client et d'administration, sans recharger : « Marchés » change de cadre (page ouverte
    // aux visiteurs), c'est là que le thème revenait en arrière
    for (const link of [
      "Portefeuilles",
      "Marchés",
      "Académie",
      "Tableau de bord",
      "Utilisateurs & rôles",
      "Journal d'audit",
      "Marchés",
    ]) {
      await followNavigation(page, "Navigation principale", link);
      await page.waitForLoadState("networkidle");
      await expectOnlyTheme(page, chosen, `${link}, sans rechargement`);
    }
    // Rechargées : appliqué avant l'affichage, sans autre thème entre-temps
    for (const path of [
      "/dashboard",
      "/markets",
      "/portfolios",
      "/academy",
      "/admin/users",
      "/admin/statistics",
      "/",
    ]) {
      await page.goto(path);
      await expectOnlyTheme(page, chosen, `${path}, rechargée`);
    }
    // Le compte de démonstration retrouve son thème
    await page.goto("/dashboard");
    await chooseTheme(page, start);
    // Sur l'interface seule, les écrans d'administration appellent des API non simulées (502) :
    // la console n'a de sens que sur la vraie plateforme
    if (isAgainstRunningStack) {
      expect(consoleProblems).toEqual([]);
    }
    await context.close();
  });
});

/**
 * Thème sombre ou clair (NFR-04, étape A du 28/10/2026) sur la plateforme réelle : avant la
 * connexion, celui du système ; le choix fait par le bouton est enregistré dans le profil et suit
 * l'utilisateur dans un autre navigateur.
 */
test.describe("thème enregistré dans le profil (plateforme réelle)", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("le thème choisi suit l'utilisateur dans un autre navigateur", async ({ browser }) => {
    const firstBrowser = await browser.newContext({ colorScheme: "light" });
    const page = await firstBrowser.newPage();
    const consoleProblems = collectConsoleProblems(page);
    await page.goto("/");
    // Avant la connexion : le thème du système
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    // Le profil peut déjà avoir un thème (exécution précédente) : il s'applique après sa lecture
    const profileRead = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/me/preferences") && response.request().method() === "GET",
    );
    await signIn(page, "instructeur@floorlight.test");
    await profileRead;
    const html = page.locator("html");
    await expect(page.getByRole("button", { name: /Passer au thème/ })).toBeVisible();
    const toggle = page.getByRole("button", { name: /Passer au thème/ });
    const chosen = (await html.getAttribute("data-theme")) === "dark" ? "light" : "dark";
    const saved = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/me/preferences") && response.request().method() === "PUT",
    );
    await toggle.click();
    expect((await saved).status()).toBe(200);
    await expect(html).toHaveAttribute("data-theme", chosen);
    expect(consoleProblems).toEqual([]);
    await firstBrowser.close();

    // Un autre navigateur, sans rien en mémoire, et un système réglé sur l'autre thème
    const otherBrowser = await browser.newContext({
      colorScheme: chosen === "dark" ? "light" : "dark",
    });
    const otherPage = await otherBrowser.newPage();
    await signIn(otherPage, "instructeur@floorlight.test");
    await expect(otherPage.locator("html")).toHaveAttribute("data-theme", chosen);
    await otherBrowser.close();
  });
});
