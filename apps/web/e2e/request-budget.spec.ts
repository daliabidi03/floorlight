import { expect, type Page, test } from "@playwright/test";

import { isAgainstRunningStack, signIn } from "./session";

/**
 * Requêtes par page et navigation rapide (NFR-01, SEC-06, ADR-094), sur la plateforme réelle et
 * pour chaque rôle :
 * - chaque écran demande au plus 15 requêtes authentifiées à son premier affichage, le tableau
 *   de bord 8 (EXT-243) ;
 * - cinq écrans ouverts en trois secondes, par des chargements complets (le pire cas : chacun relit
 *   le cadre de l'application), ne reçoivent pas un seul « Trop de requêtes » (429).
 * Le quota du compte (20 requêtes par seconde, rafale de 80, ADR-005 §9) n'est pas relevé : ce sont
 * les écrans qui demandent moins. Ce fichier passe seul, après tous les autres parcours
 * (playwright.config.ts) : à côté d'eux, il compterait aussi leurs requêtes sur les mêmes comptes.
 */

/** Requêtes authentifiées au plus, au premier affichage d'un écran (demande du 18/11/2026). */
const MAX_AUTHENTICATED_REQUESTS = 15;
/** Le tableau de bord, une seule lecture agrégée : 8 au plus, cadre compris (EXT-243, B.7). */
const DASHBOARD_MAX_AUTHENTICATED_REQUESTS = 8;
const DASHBOARD = "/dashboard";
/** Cinq écrans en trois secondes : un toutes les 450 ms au moins, pause comprise. */
const FAST_NAVIGATION_STEP_MS = 450;
const FAST_NAVIGATION_WINDOW_MS = 3_000;
/** Le seau du compte se remplit en quatre secondes (80 jetons à 20 par seconde). */
const BUCKET_REFILL_MS = 4_000;
const TOO_MANY_REQUESTS = 429;

interface RoleJourney {
  role: string;
  email: string;
  /** Cinq écrans du rôle, dont son tableau de bord et ses écrans les plus lourds. */
  pages: string[];
}

const JOURNEYS: RoleJourney[] = [
  {
    role: "apprenant",
    email: "trader@floorlight.test",
    pages: ["/dashboard", "/markets", "/portfolios", "/my-analyses", "/trade"],
  },
  {
    role: "formateur",
    email: "instructeur@floorlight.test",
    pages: ["/dashboard", "/markets", "/academy", "/academy/learners", "/arena"],
  },
  {
    role: "analyste",
    email: "analyste@floorlight.test",
    pages: ["/dashboard", "/stress-testing", "/my-analyses", "/actuarial", "/markets"],
  },
  {
    role: "administrateur",
    email: "admin@floorlight.test",
    pages: ["/dashboard", "/admin/users", "/admin/supervision", "/admin/results", "/my-analyses"],
  },
];

/** Les réponses de l'API reçues par le navigateur, avec ou sans jeton, et leur statut. */
function recordApiCalls(page: Page) {
  const calls: { path: string; isAuthenticated: boolean; status: number }[] = [];
  page.on("response", (response) => {
    const request = response.request();
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/")) {
      calls.push({
        path: `${request.method()} ${url.pathname}`,
        isAuthenticated: request.headers().authorization !== undefined,
        status: response.status(),
      });
    }
  });
  return calls;
}

/** Un écran affiché pour de bon : son titre, et pas celui d'une erreur. */
async function expectScreen(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Erreur" })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Trop de requêtes" })).toHaveCount(0);
}

test.describe("Requêtes par page et navigation rapide (plateforme réelle)", () => {
  test.skip(!isAgainstRunningStack, "Le quota du gateway décide : plateforme réelle seulement.");

  test.afterEach(async ({ page }) => {
    const logout = await page.request.post("/api/v1/auth/logout");
    expect(logout.ok()).toBe(true);
  });

  for (const journey of JOURNEYS) {
    test(`le compte ${journey.role} : au plus ${String(MAX_AUTHENTICATED_REQUESTS)} requêtes par écran`, async ({
      page,
    }, testInfo) => {
      test.setTimeout(120_000);
      await signIn(page, journey.email);
      await page.waitForLoadState("networkidle");
      const counts: Record<string, number> = {};

      for (const path of journey.pages) {
        const calls = recordApiCalls(page);
        await page.goto(path);
        await expectScreen(page);
        await page.waitForLoadState("networkidle");
        counts[path] = calls.filter((call) => call.isAuthenticated).length;
      }

      await testInfo.attach("requêtes authentifiées par écran", {
        body: JSON.stringify(counts, null, 2),
        contentType: "application/json",
      });
      for (const [path, count] of Object.entries(counts)) {
        expect(count, path).toBeLessThanOrEqual(
          path === DASHBOARD ? DASHBOARD_MAX_AUTHENTICATED_REQUESTS : MAX_AUTHENTICATED_REQUESTS,
        );
      }
    });

    test(`le compte ${journey.role} : cinq écrans en trois secondes, aucun 429`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await signIn(page, journey.email);
      await page.waitForLoadState("networkidle");
      // Le seau plein, comme pour un utilisateur qui vient d'arriver sur son tableau de bord
      await page.waitForTimeout(BUCKET_REFILL_MS);
      const calls = recordApiCalls(page);

      const start = Date.now();
      let lastOpenedAt = start;
      for (const path of journey.pages) {
        lastOpenedAt = Date.now();
        await page.goto(path, { waitUntil: "commit" });
        await page.waitForTimeout(FAST_NAVIGATION_STEP_MS);
      }
      // Les cinq écrans ont bien été ouverts en moins de trois secondes
      expect(lastOpenedAt - start).toBeLessThan(FAST_NAVIGATION_WINDOW_MS);
      await expectScreen(page);
      await page.waitForLoadState("networkidle");

      expect(calls.filter((call) => call.status === TOO_MANY_REQUESTS)).toEqual([]);
    });
  }
});
