import { type BrowserContext, type Cookie, expect, type Page, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/**
 * Rafraîchissements simultanés de la session (ADR-005 §1, problème ouvert n° 6 de la Phase 3) :
 * un seul renouvellement à la fois dans le navigateur, et fenêtre de grâce sur le serveur.
 * Le compte instructeur est peu utilisé par les autres parcours (limite par utilisateur du gateway).
 */

const REFRESH_URL = "**/api/v1/auth/refresh";
const REFRESH_COOKIE = "floorlight_refresh";
const PROTECTED_PAGE = "/markets";
/** Durée pendant laquelle le serveur « réfléchit » : les deux onglets se croisent forcément. */
const SLOW_REFRESH_MS = 800;

async function expectSignedIn(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { level: 1, name: "Marchés" })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${PROTECTED_PAGE}$`));
}

async function refreshCookieOf(context: BrowserContext): Promise<Cookie> {
  const cookie = (await context.cookies()).find(({ name }) => name === REFRESH_COOKIE);
  if (cookie === undefined) {
    throw new Error("Le navigateur n'a pas de cookie de rafraîchissement.");
  }
  return cookie;
}

test.describe("rafraîchissements simultanés de la session (plateforme réelle)", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");
  // Un seul compte : les trois parcours l'un après l'autre, sous la limite par utilisateur du gateway
  test.describe.configure({ mode: "serial" });

  test("deux rechargements à moins de 50 ms : la session reste ouverte", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "instructeur@floorlight.test");
    await page.goto(PROTECTED_PAGE);
    await expectSignedIn(page);

    // Second chargement 20 ms après le premier, qu'il interrompt (navigations et non page.reload :
    // le rechargement interrompu détache parfois la page, et page.reload échoue alors)
    const firstLoad = page.goto(PROTECTED_PAGE).catch((error: unknown) => error);
    await page.waitForTimeout(20);
    await page.goto(PROTECTED_PAGE);
    await firstLoad;

    await expectSignedIn(page);
    // Et la session survit encore à un rechargement ordinaire
    await page.reload();
    await expectSignedIn(page);
    expect(consoleProblems.filter((problem) => !problem.includes("ERR_ABORTED"))).toEqual([]);
  });

  test("un rafraîchissement coupé par un rechargement : l'ancien cookie, présenté de nouveau, garde la session", async ({
    page,
    context,
  }) => {
    // Cas exact du problème n° 6, rendu certain : le serveur fait la rotation, mais la réponse
    // n'arrive jamais au navigateur (le second rechargement l'a coupée). Le navigateur garde donc
    // l'ancien cookie, et le présente au chargement suivant.
    await signIn(page, "instructeur@floorlight.test");
    await page.goto(PROTECTED_PAGE);
    await expectSignedIn(page);
    const oldCookie = await refreshCookieOf(context);
    await page.route(
      REFRESH_URL,
      async (route) => {
        await route.fetch(); // le serveur fait la rotation…
        await context.addCookies([oldCookie]); // …le navigateur garde l'ancien cookie…
        await route.abort("aborted"); // …et ne reçoit jamais la réponse
      },
      { times: 1 },
    );
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Marchés" })).toBeHidden();

    const replay = page.waitForResponse((response) =>
      response.url().endsWith("/api/v1/auth/refresh"),
    );
    await page.reload();

    expect((await replay).status()).toBe(200);
    await expectSignedIn(page);
    expect((await refreshCookieOf(context)).value).not.toBe(oldCookie.value);
  });

  test("deux onglets qui rafraîchissent en même temps : une seule requête de rafraîchissement", async ({
    page,
    context,
  }) => {
    await signIn(page, "instructeur@floorlight.test");
    await page.close();
    const refreshRequests: string[] = [];
    context.on("request", (request) => {
      if (request.url().endsWith("/api/v1/auth/refresh")) {
        refreshRequests.push(request.url());
      }
    });
    await context.route(REFRESH_URL, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, SLOW_REFRESH_MS));
      await route.continue();
    });

    const [firstTab, secondTab] = await Promise.all([context.newPage(), context.newPage()]);
    const consoleProblems = [
      ...collectConsoleProblems(firstTab),
      ...collectConsoleProblems(secondTab),
    ];
    await Promise.all([firstTab.goto(PROTECTED_PAGE), secondTab.goto(PROTECTED_PAGE)]);

    await expectSignedIn(firstTab);
    await expectSignedIn(secondTab);
    expect(refreshRequests).toHaveLength(1);
    expect(consoleProblems).toEqual([]);
  });
});
