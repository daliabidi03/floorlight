import { expect, type Page, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/** Les pages publiques dont on suit chaque lien (en-tête, accueil, pied de page, contenu). */
const PUBLIC_PAGES = ["/", "/discover", "/about", "/login", "/register"];
/** Titre (pour les lecteurs d'écran) de la page d'une adresse inconnue. */
const NOT_FOUND = "Page introuvable";

/** Les liens internes d'une page, sans doublon : chemins et ancres. */
async function internalLinks(page: Page): Promise<string[]> {
  const hrefs = await page
    .locator("a[href]")
    .evaluateAll((links) =>
      links.map((link) => link.getAttribute("href") ?? "").filter((href) => href.startsWith("/")),
    );
  return [...new Set(hrefs)].sort();
}

/**
 * B2 (pages publiques finales) : chaque lien des pages publiques mène à une vraie page. Sans
 * session, un écran réservé renvoie à la connexion, qui garde l'adresse demandée ; avec une session,
 * on arrive sur l'écran demandé, jamais sur une page introuvable ni sur un autre écran.
 */
test.describe("liens des pages publiques", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("sans session : chaque lien mène à sa page, ou à la connexion qui la garde", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const consoleProblems = collectConsoleProblems(page);
    const visited = new Set<string>();
    for (const start of PUBLIC_PAGES) {
      await page.goto(start);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      for (const href of await internalLinks(page)) {
        if (visited.has(href)) {
          continue;
        }
        visited.add(href);
        await page.goto(href);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await expect(page.getByText(NOT_FOUND)).toHaveCount(0);
        const landed = new URL(page.url());
        const wanted = new URL(href, landed);
        if (landed.pathname === "/login" && wanted.pathname !== "/login") {
          expect(landed.searchParams.get("redirection"), href).toBe(
            wanted.pathname + wanted.search,
          );
        } else {
          expect(landed.pathname, href).toBe(wanted.pathname);
        }
      }
    }
    expect(consoleProblems).toEqual([]);
  });

  test("avec une session : chaque lien mène à la page demandée", async ({ page }) => {
    test.setTimeout(180_000);
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "trader@floorlight.test");
    const visited = new Set<string>();
    for (const start of ["/", "/discover", "/about"]) {
      await page.goto(start);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      for (const href of await internalLinks(page)) {
        if (visited.has(href) || href.startsWith("/login") || href.startsWith("/register")) {
          continue;
        }
        visited.add(href);
        await page.goto(href);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await expect(page.getByText(NOT_FOUND)).toHaveCount(0);
        const landed = new URL(page.url());
        expect(landed.pathname, href).toBe(new URL(href, landed).pathname);
      }
    }
    expect(consoleProblems).toEqual([]);
  });
});
