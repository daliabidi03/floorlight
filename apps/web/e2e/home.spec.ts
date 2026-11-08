import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { mockHome } from "./interface-home";
import { THEME_VARIANTS, usePreferences } from "./preferences";
import {
  loadShift,
  pageLongTasks,
  renderingReport,
  startMainThreadTrace,
  startRenderingWatch,
  stopMainThreadTrace,
  watchLoadShifts,
} from "./rendering";
import { collectConsoleProblems, isAgainstRunningStack } from "./session";

/**
 * Page d'accueil (ADR-033) : le port de nuit, les quatre marchés, le marché, ce qui bouge, la
 * planète et les titres du jour ; vraies données avec E2E_BASE_URL. Dans un vrai navigateur : WCAG 2.2 AA dans les deux thèmes, aucun décalage ni
 * tâche longue pendant le défilement, clavier, petit mobile, console propre.
 */
const HERO = "Voyez clair dans les marchés.";

/** La hauteur de chaque section de la page, par son titre. */
function sectionHeights(page: Page): Promise<Record<string, number>> {
  return page.locator("main section[aria-labelledby]").evaluateAll((sections) => {
    const heights: Record<string, number> = {};
    for (const section of sections) {
      if (section.parentElement?.closest("section") === null) {
        const title = section.getAttribute("aria-labelledby") ?? "";
        heights[title] = Math.round(section.getBoundingClientRect().height);
      }
    }
    return heights;
  });
}
const SUMMARY = "Le marché, maintenant.";
const MOVERS = "Ce qui bouge.";
const NEWS = "Les titres du jour.";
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
    // Selon l'heure : ce qui est coté, ou, toutes les places fermées, ce qui est suivi (ADR-042 D6)
    await expect(hero).toContainText(/\d[\d\u202f\u00a0]*\s*instruments (cotés|suivis)/);
    await expect(
      hero.getByRole("button", { name: /instruments (cotés|suivis)/ }).first(),
    ).toBeVisible();
    await expect(hero.getByRole("link", { name: "Commencer gratuitement" })).toHaveAttribute(
      "href",
      "/register",
    );
    // B2 : la recherche d'actif n'est pas sur les pages publiques (elle reste dans l'application)
    await expect(page.getByRole("button", { name: /Rechercher un actif/ })).toHaveCount(0);
    await expect(page.getByRole("combobox", { name: /Rechercher/ })).toHaveCount(0);
    await scrollThrough(page);

    const summary = page.getByRole("region", { name: SUMMARY });
    const watchList = summary.getByRole("region", { name: "À suivre" });
    // Un visiteur ne voit aucun cours de Yahoo Finance : ces cours sont comptés, jamais chiffrés
    await expect(watchList).toContainText("réservés aux inscrits");
    await expect(watchList.getByRole("button", { name: /S&P 500/ })).toHaveCount(0);
    await expect(
      watchList.getByRole("button", { name: /TUNINDEX : voir la source$/ }),
    ).toContainText("%");
    await expect(summary.getByRole("group", { name: /Graphique/ })).toBeVisible();

    const markets = page.getByRole("region", { name: MOVERS });
    await expect(markets.getByRole("tab", { name: "Actions", selected: true })).toBeVisible();
    await expect(
      markets.getByRole("region", { name: "Plus fortes hausses : Actions" }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: NEWS })).toBeVisible();
    // L'avertissement est discret, dans le pied de page (NFR-10, ADR-033 D8)
    await expect(page.getByRole("note")).toHaveCount(0);
    await expect(page.getByRole("contentinfo")).toContainText("aucun conseil en investissement");
    expect(problems).toEqual([]);
  });

  for (const variant of THEME_VARIANTS) {
    test(`WCAG 2.2 AA sur toute la page — thème ${variant.name}`, async ({ page }) => {
      await usePreferences(page, variant);
      await page.goto("/");
      await scrollThrough(page);
      await expect(
        page.getByRole("region", { name: SUMMARY }).getByRole("group", { name: /Graphique/ }),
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
    await scrollThrough(page);
    const markets = page.getByRole("region", { name: MOVERS });
    await markets.getByRole("tab", { name: "Actions" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(markets.getByRole("tab", { name: "Devises", selected: true })).toBeFocused();

    const summary = page.getByRole("region", { name: SUMMARY });
    await summary.getByRole("radio", { name: "1 mois" }).click();
    await expect(summary.getByRole("radio", { name: "1 mois" })).toBeChecked();
    await expect(summary.getByText(/sur un mois/).first()).toBeVisible();
  });

  test("« Quatre marchés » : chaque chiffre s'explique au clic sur « ? », jamais au survol", async ({
    page,
  }) => {
    await page.goto("/");
    const section = page.getByRole("region", { name: "Quatre marchés, une seule salle." });
    const question = section.getByRole("button", { name: /D'où vient ce chiffre : .* Actions \?/ });
    const card = page.getByRole("dialog");

    await question.hover();
    await expect(card).toBeHidden();

    await question.click();
    await expect(card).toBeVisible();
    await page.mouse.click(4, 4);
    await expect(card).toBeHidden();

    await question.focus();
    await page.keyboard.press("Enter");
    await expect(card).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(card).toBeHidden();
    await expect(question).toBeFocused();
  });

  test("le crédit de la vidéo a quitté l'accueil pour la page des sources", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Lam Bill")).toHaveCount(0);

    await page.goto("/sources#credits");
    await expect(page.getByRole("link", { name: "Lam Bill, sur Pexels" })).toBeVisible();
  });

  test("au clavier : une fiche de source s'ouvre au focus, Entrée mène à son lien", async ({
    page,
  }) => {
    await page.goto("/");
    const figure = page.getByRole("button", { name: /instruments (cotés|suivis)/ }).first();
    await expect(figure).not.toContainText("—");
    await page.getByRole("link", { name: "Voir les marchés" }).focus();
    await page.keyboard.press("Tab");
    await expect(figure).toBeFocused();

    const card = page.getByRole("dialog");
    await expect(card).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(card.getByRole("link", { name: /^Source : / }).first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(figure).toBeFocused();
  });

  test("avec moins d'animations, l'image fixe remplace la vidéo", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("video")).toHaveCount(0);
    await expect(page.locator("picture img")).toBeVisible();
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

  for (const width of [320, 390, 412]) {
    test(`${width} px : l'ouverture ne bouge pas quand ses chiffres arrivent`, async ({ page }) => {
      // Lighthouse du 08/11/2026 (téléphone de 412 px) : « instruments cotés en ce moment, sur
      // 1 105 » passait sur deux lignes à l'arrivée des chiffres, le bas de l'ouverture remontait
      // de 8 px (CLS 0,133)
      await page.setViewportSize({ width, height: 823 });
      await watchLoadShifts(page);
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: HERO })).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("region", { name: HERO })).toContainText(/\d\s*instruments/);

      expect(await loadShift(page)).toBe(0);
    });
  }

  test("à l'approche des marchés, la page reste où le visiteur l'a laissée", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: HERO })).toBeVisible();
    await page.waitForLoadState("networkidle");

    // Juste avant le portail : il se charge sans que le visiteur ne touche à rien. Parcours réel
    // du 08/11/2026 : les onglets des classes d'actifs faisaient descendre la page de 1 349 px.
    const stop = await page.locator("main [aria-busy='true']").evaluate((portal) => {
      const top = portal.getBoundingClientRect().top + window.scrollY;
      const position = Math.max(Math.round(top - window.innerHeight - 100), 0);
      window.scrollTo(0, position);
      return position;
    });
    await expect(page.getByRole("heading", { name: SUMMARY })).toBeAttached();
    await page.waitForLoadState("networkidle");

    expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(stop);
  });

  for (const width of [1440, 768, 390]) {
    test(`réseau lent, ${width} px : aucune section ne change de hauteur quand ses données arrivent`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: HERO })).toBeVisible();
      await page.waitForLoadState("networkidle");

      let answerRequests: () => void = () => undefined;
      const slowNetwork = new Promise<void>((resolve) => {
        answerRequests = resolve;
      });
      await page.route(/\/api\/v1\//, async (route) => {
        await slowNetwork;
        await route.fallback();
      });
      await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
      });
      await expect(page.getByRole("heading", { name: "Le marché, maintenant." })).toBeAttached();

      const whileLoading = await sectionHeights(page);
      answerRequests();
      await page.waitForLoadState("networkidle");
      await expect(
        page.getByRole("heading", { name: "Cinq ans pour juger une idée." }),
      ).toBeAttached();

      expect(await sectionHeights(page)).toEqual(whileLoading);
    });
  }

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
