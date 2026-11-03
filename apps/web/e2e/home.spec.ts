import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { mockHome } from "./interface-home";
import { THEME_VARIANTS, usePreferences } from "./preferences";
import {
  pageLongTasks,
  renderingReport,
  startMainThreadTrace,
  startRenderingWatch,
  stopMainThreadTrace,
} from "./rendering";
import { collectConsoleProblems, isAgainstRunningStack } from "./session";

/**
 * Page d'accueil, portail de marché vivant (refonte 2, ADR-022) : l'ouverture et ses vrais
 * chiffres, le résumé des marchés, les marchés par classe, les actualités et ce que Floorlight fait
 * apprendre ; vraies données avec E2E_BASE_URL. Dans un vrai navigateur : WCAG 2.2 AA dans les deux
 * thèmes, aucun décalage ni tâche longue pendant le défilement, clavier, petit mobile, console propre.
 */
const HERO = "La salle de marché, en direct.";
const QUICK_WHEEL_PX = 600;
const CAREFUL_WHEEL_PX = 240;
const WHEEL_PAUSE_MS = 60;
const WHOLE_PAGE_TIMEOUT_MS = 60_000;

async function scrollThrough(page: Page, stepPx = QUICK_WHEEL_PX): Promise<void> {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let position = 0; position < height; position += stepPx) {
    await page.mouse.wheel(0, stepPx);
    await page.waitForTimeout(WHEEL_PAUSE_MS);
  }
}

test.describe("page d'accueil, portail de marché", () => {
  test.describe.configure({ timeout: WHOLE_PAGE_TIMEOUT_MS });

  test.beforeEach(async ({ page }) => {
    if (!isAgainstRunningStack) {
      await mockHome(page);
    }
  });

  test("ouvre sur les vrais chiffres, puis le résumé, les marchés et les actualités", async ({
    page,
  }) => {
    const problems = collectConsoleProblems(page);
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1, name: HERO })).toBeVisible();
    const hero = page.getByRole("region", { name: HERO });
    await expect(hero).toContainText(/sur \d[\d\u202f\u00a0]* actions/);
    await expect(
      hero.getByRole("link", { name: /^Source : calcul de Floorlight/ }).first(),
    ).toHaveAttribute("href", "/sources#methode-catalogue");
    await expect(hero.getByRole("link", { name: "Commencer gratuitement" })).toHaveAttribute(
      "href",
      "/register",
    );
    // B2 : la recherche d'actif n'est pas sur les pages publiques (elle reste dans l'application)
    await expect(page.getByRole("button", { name: /Rechercher un actif/ })).toHaveCount(0);
    await expect(page.getByRole("combobox", { name: /Rechercher/ })).toHaveCount(0);
    await scrollThrough(page);

    const summary = page.getByRole("region", { name: "Résumé des marchés" });
    const watchList = summary.getByRole("region", { name: "À suivre" });
    // Un visiteur ne voit aucun cours de Yahoo Finance : ces cours sont comptés, jamais chiffrés
    await expect(watchList).toContainText("réservés aux inscrits");
    await expect(watchList.getByRole("button", { name: /S&P 500/ })).toHaveCount(0);
    await expect(watchList.getByRole("button", { name: /TUNINDEX/ })).toContainText("%");
    await expect(summary.getByRole("group", { name: /Graphique/ })).toBeVisible();
    await expect(summary.getByText("À retenir")).toBeVisible();

    const markets = page.getByRole("region", { name: "Marchés" });
    await expect(markets.getByRole("tab", { name: "Actions", selected: true })).toBeVisible();
    await expect(
      markets.getByRole("region", { name: "Plus fortes hausses : Actions" }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: "Actualités" })).toBeVisible();
    // Les sources ont leur page : le pied de page y renvoie (ADR-029 D4)
    await expect(
      page.getByRole("contentinfo").getByRole("link", { name: "D'où viennent les données" }),
    ).toHaveAttribute("href", "/sources");
    expect(problems).toEqual([]);
  });

  for (const variant of THEME_VARIANTS) {
    test(`WCAG 2.2 AA sur toute la page — thème ${variant.name}`, async ({ page }) => {
      await usePreferences(page, variant);
      await page.goto("/");
      await scrollThrough(page);
      await expect(
        page.getByRole("region", { name: "Résumé des marchés" }).getByText("À retenir"),
      ).toBeVisible();
      // Tout est chargé ; l'analyse se fait depuis le haut, où l'en-tête collant ne cache rien
      await page.evaluate(() => {
        window.scrollTo(0, 0);
      });

      expect((await analyzeAccessibility(page)).violations).toEqual([]);
    });
  }

  test("au clavier : les onglets de marché, la période et les cartes répondent", async ({
    page,
  }) => {
    await page.goto("/");
    const markets = page.getByRole("region", { name: "Marchés" });
    await markets.getByRole("tab", { name: "Actions" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(markets.getByRole("tab", { name: "Devises", selected: true })).toBeFocused();

    const summary = page.getByRole("region", { name: "Résumé des marchés" });
    await summary.getByRole("radio", { name: "1 mois" }).click();
    await expect(summary.getByRole("radio", { name: "1 mois" })).toBeChecked();
    await expect(summary.getByText(/sur un mois/).first()).toBeVisible();
  });

  test("aucun décalage ni tâche longue pendant le défilement de toute la page", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: HERO })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await startRenderingWatch(page);
    const trace = await startMainThreadTrace(page);

    await scrollThrough(page, CAREFUL_WHEEL_PX);

    const tasks = await stopMainThreadTrace(trace);
    const report = await renderingReport(page);
    expect(pageLongTasks(tasks), JSON.stringify(tasks)).toEqual([]);
    expect(report.layoutShift, report.shiftedElements.join(" | ")).toBe(0);
  });

  test("sur un petit mobile, la page tient dans la largeur de l'écran", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/");
    await scrollThrough(page);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
