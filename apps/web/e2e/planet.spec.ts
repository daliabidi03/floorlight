import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { THEME_VARIANTS, usePreferences } from "./preferences";
import { renderingReport, startRenderingWatch } from "./rendering";
import { isAgainstRunningStack, mockGlossary } from "./session";

/** Places de la carte pour l'interface seule (API simulée) : New York et Paris ouvertes, Tokyo fermée. */
const INTERFACE_PLACES = {
  places: [
    {
      code: "NYSE",
      name: "New York Stock Exchange",
      city: "New York",
      latitude: 40.7519,
      longitude: -73.982,
      timezone: "America/New_York",
      sessionState: "OPEN",
      nextChangeAt: "2099-01-01T21:00:00Z",
      nextSessionState: "CLOSED",
      referenceSymbol: "SPX",
      referenceName: "S&P 500",
    },
    {
      code: "EURONEXT_PARIS",
      name: "Euronext Paris",
      city: "Paris",
      latitude: 48.8686,
      longitude: 2.3314,
      timezone: "Europe/Paris",
      sessionState: "OPEN",
      nextChangeAt: "2099-01-01T16:30:00Z",
      nextSessionState: "CLOSED",
      referenceSymbol: "MC",
      referenceName: "LVMH",
    },
    {
      code: "TSE",
      name: "Bourse de Tokyo",
      city: "Tokyo",
      latitude: 35.687,
      longitude: 139.7495,
      timezone: "Asia/Tokyo",
      sessionState: "CLOSED",
      nextChangeAt: "2099-01-01T23:00:00Z",
      nextSessionState: "PRE_OPEN",
      referenceSymbol: "7203",
      referenceName: "Toyota Motor",
    },
    {
      code: "FOREX",
      name: "Marché des changes (Forex, de gré à gré)",
      city: null,
      latitude: null,
      longitude: null,
      timezone: "America/New_York",
      sessionState: "OPEN",
      nextChangeAt: "2099-01-02T22:00:00Z",
      nextSessionState: "CLOSED",
      referenceSymbol: "EURUSD",
      referenceName: "Euro / Dollar américain",
    },
  ],
  locationSource: {
    code: "NATURAL_EARTH",
    name: "Natural Earth, Populated Places 1:10m v5.1.2 (coordonnées des villes des places)",
    url: "https://www.naturalearthdata.com/",
    licence: "Domaine public",
    retrievedAt: null,
  },
};

/**
 * « La planète des marchés » sur la page d'accueil (EXT-11), dans un vrai navigateur : dessin,
 * clavier, accessibilité dans les deux thèmes, et ni décalage de mise en page ni tâche longue
 * pendant ses animations (lueurs et flux).
 */
test.describe("la planète des marchés", () => {
  test.beforeEach(async ({ page }) => {
    if (!isAgainstRunningStack) {
      await mockGlossary(page);
      await page.route("**/api/v1/market/public/places", (route) =>
        route.fulfill({ json: INTERFACE_PLACES }),
      );
    }
  });

  for (const variant of THEME_VARIANTS) {
    test(`s'allume sur la page d'accueil et respecte WCAG 2.2 AA — thème ${variant.name}`, async ({
      page,
    }, testInfo) => {
      await usePreferences(page, variant);
      await page.goto("/");

      const planet = page.getByRole("region", { name: "La planète des marchés" });
      await expect(
        planet.getByRole("img", { name: /places de cotation ouvertes sur/ }),
      ).toBeVisible();
      await expect(planet.getByRole("group", { name: "Villes de la carte" })).toBeVisible();
      await expect(planet).toContainText("À retenir");
      expect((await analyzeAccessibility(page)).violations).toEqual([]);
      await planet.screenshot({ path: testInfo.outputPath(`planete-${variant.name}.png`) });
    });
  }

  test("au clavier, chaque ville se détaille ; le tableau des places dit tout sans le dessin", async ({
    page,
  }) => {
    await page.goto("/");
    const planet = page.getByRole("region", { name: "La planète des marchés" });
    const paris = planet.getByRole("button", { name: /^Paris/ });

    await paris.focus();
    await expect(paris).toHaveAttribute("aria-pressed", "true");
    await expect(planet).toContainText("Euronext Paris");
    await expect(planet).toContainText("heure locale");

    await planet.getByRole("button", { name: "Voir les places en tableau" }).click();
    await expect(
      planet.getByRole("table", { name: "Places de cotation, leur état et leur heure locale" }),
    ).toBeVisible();
  });

  test("le squelette a la taille de la carte : rien ne bouge quand ses données arrivent", async ({
    page,
  }) => {
    test.skip(isAgainstRunningStack, "La réponse est retardée par l'API simulée.");
    await page.unroute("**/api/v1/market/public/places");
    let release: () => void = () => undefined;
    const answered = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/api/v1/market/public/places", async (route) => {
      await answered;
      await route.fulfill({ json: INTERFACE_PLACES });
    });
    await page.goto("/");
    const planet = page.getByRole("region", { name: "La planète des marchés" });
    await expect(planet.locator("[aria-busy='true']")).toBeVisible();
    await page.waitForLoadState("load");
    await startRenderingWatch(page);

    release();
    await expect(
      planet.getByRole("img", { name: /places de cotation ouvertes sur/ }),
    ).toBeVisible();
    await page.waitForTimeout(500);

    expect((await renderingReport(page)).layoutShift).toBe(0);
  });

  test("aucun décalage de mise en page ni tâche longue pendant les animations de la carte", async ({
    page,
  }) => {
    await page.goto("/");
    const planet = page.getByRole("region", { name: "La planète des marchés" });
    const map = planet.getByRole("img", { name: /places de cotation ouvertes sur/ });
    await expect(map).toBeVisible();
    await page.waitForLoadState("networkidle");
    await startRenderingWatch(page);

    // Le pointeur parcourt la carte : chaque ville survolée se détaille à côté
    const box = await map.boundingBox();
    if (box !== null) {
      for (let step = 0; step <= 20; step += 1) {
        await page.mouse.move(box.x + (box.width * step) / 20, box.y + box.height * 0.3);
      }
    }
    await planet.getByRole("button", { name: /^Tokyo/ }).focus();
    await page.waitForTimeout(2_500);

    const report = await renderingReport(page);
    expect(report.longTasks).toEqual([]);
    expect(report.layoutShift).toBe(0);
  });
});
