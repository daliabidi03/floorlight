import { expect, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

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
