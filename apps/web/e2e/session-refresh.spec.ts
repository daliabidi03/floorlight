import { type BrowserContext, type Cookie, expect, type Page, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/**
 * Rafraîchissements simultanés de la session (ADR-005 §1, problème ouvert n° 6 de la Phase 3) :
 * un seul renouvellement à la fois dans le navigateur, et fenêtre de grâce sur le serveur.
 * Le compte instructeur est peu utilisé par les autres parcours (limite par utilisateur du gateway).
 */

const REFRESH_URL = "**/api/v1/auth/refresh";
const REFRESH_COOKIE = "floorlight_refresh";
// Un écran que seul un compte connecté voit : « /markets » est aussi lisible par un visiteur
// depuis l'ADR-029 (même adresse, deux vues), il ne prouverait plus la session
const PROTECTED_PAGE = "/profile";
const PROTECTED_HEADING = "Mon profil";
/** Durée pendant laquelle le serveur « réfléchit » : les deux onglets se croisent forcément. */
const SLOW_REFRESH_MS = 800;

async function expectSignedIn(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { level: 1, name: PROTECTED_HEADING })).toBeVisible();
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
    // Le second rechargement part dans la page, à l'instant où le premier envoie son
    // rafraîchissement : le cas qui fermait la session (le serveur fait la rotation, la réponse
    // n'arrive jamais). Deux navigations lancées par Playwright se gênaient l'une l'autre.
    await page.addInitScript(() => {
      if (sessionStorage.getItem("e2e.second-reload") !== "armed") {
        return;
      }
      const originalFetch = window.fetch.bind(window);
      window.fetch = (input, init) => {
        const answer = originalFetch(input, init);
        const url = input instanceof Request ? input.url : String(input);
        if (url.endsWith("/api/v1/auth/refresh")) {
          sessionStorage.setItem("e2e.second-reload", String(Date.now()));
          window.location.reload();
        }
        return answer;
      };
    });
    const refreshes: string[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith("/api/v1/auth/refresh")) {
        refreshes.push(request.url());
      }
    });

    const firstReloadAt = await page.evaluate(() => {
      sessionStorage.setItem("e2e.second-reload", "armed");
      window.location.reload();
      return Date.now();
    });

    await expect.poll(() => refreshes.length).toBeGreaterThanOrEqual(2);
    await expectSignedIn(page);
    const secondReloadAt = Number(
      await page.evaluate(() => sessionStorage.getItem("e2e.second-reload")),
    );
    test.info().annotations.push({
      type: "intervalle entre les deux rechargements",
      description: `${String(secondReloadAt - firstReloadAt)} ms`,
    });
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
    let markCut: () => void = () => undefined;
    const cut = new Promise<void>((resolve) => {
      markCut = resolve;
    });
    await page.route(
      REFRESH_URL,
      async (route) => {
        await route.fetch(); // le serveur fait la rotation…
        await context.addCookies([oldCookie]); // …le navigateur garde l'ancien cookie…
        await route.abort("aborted"); // …et ne reçoit jamais la réponse
        markCut();
      },
      { times: 1 },
    );
    await page.reload();
    // La coupure est terminée avant le rechargement suivant : aucune course entre les deux
    await cut;
    await expect(page.getByRole("heading", { level: 1, name: PROTECTED_HEADING })).toBeHidden();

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
