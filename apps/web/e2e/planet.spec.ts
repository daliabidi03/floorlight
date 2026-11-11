import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { THEME_VARIANTS, usePreferences } from "./preferences";
import {
  pageLongTasks,
  renderingReport,
  startMainThreadTrace,
  startRenderingWatch,
  stopMainThreadTrace,
} from "./rendering";
import { INTERFACE_PLACES, isAgainstRunningStack, mockGlossary } from "./session";

/**
 * « La planète des marchés » sur la page Découvrir (EXT-11), dans un vrai navigateur : dessin,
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
    test(`s'allume sur la page Découvrir et respecte WCAG 2.2 AA — thème ${variant.name}`, async ({
      page,
    }, testInfo) => {
      await usePreferences(page, variant);
      await page.goto("/discover");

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
    await page.goto("/discover");
    const planet = page.getByRole("region", { name: "La planète des marchés" });
    // Toutes les villes sont dans la liste ; seules les villes ouvertes ont leur pastille (EXT-73)
    const cities = planet.getByLabel("Choisir une ville");

    await cities.focus();
    await cities.selectOption("Paris");
    await expect(cities).toHaveValue("Paris");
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
    await page.goto("/discover");
    const planet = page.getByRole("region", { name: "La planète des marchés" });
    await expect(planet.locator("[aria-busy='true']")).toBeVisible();
    await page.waitForLoadState("load");
    await startRenderingWatch(page);

    release();
    await expect(
      planet.getByRole("img", { name: /places de cotation ouvertes sur/ }),
    ).toBeVisible();
    await page.waitForTimeout(500);

    const report = await renderingReport(page);
    expect(report.layoutShift, report.shiftedElements.join(" | ")).toBe(0);
  });

  test("aucun décalage de mise en page ni tâche longue pendant les animations de la carte", async ({
    page,
  }) => {
    await page.goto("/discover");
    const planet = page.getByRole("region", { name: "La planète des marchés" });
    const map = planet.getByRole("img", { name: /places de cotation ouvertes sur/ });
    await expect(map).toBeVisible();
    await page.waitForLoadState("networkidle");
    await startRenderingWatch(page);
    const trace = await startMainThreadTrace(page);

    // Le pointeur parcourt la carte : chaque ville survolée se détaille à côté
    const box = await map.boundingBox();
    if (box !== null) {
      for (let step = 0; step <= 20; step += 1) {
        await page.mouse.move(box.x + (box.width * step) / 20, box.y + box.height * 0.3);
      }
    }
    // Une ville choisie dans la liste se détaille aussi, sans rien déplacer (EXT-73)
    await planet.getByLabel("Choisir une ville").selectOption("Tokyo");
    await page.waitForTimeout(2_500);

    const tasks = await stopMainThreadTrace(trace);
    const report = await renderingReport(page);
    // Plus de 50 ms de processeur de la page (ADR-013 D11) ; les durées réelles accompagnent l'échec
    expect(pageLongTasks(tasks), `durées réelles ${JSON.stringify(report.longTasks)}`).toEqual([]);
    expect(report.layoutShift, report.shiftedElements.join(" | ")).toBe(0);
  });
});
