import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { mockHome } from "./interface-home";
import {
  loadShift,
  pageLongTasks,
  renderingReport,
  startMainThreadTrace,
  startRenderingWatch,
  stopMainThreadTrace,
  watchLoadShifts,
} from "./rendering";
import { collectConsoleProblems, isAgainstRunningStack, openAdminSession } from "./session";

/**
 * Page d'accueil scroll-chorégraphiée (ADR-063) : quatre étages épinglés entre des bandes, un seul
 * gestionnaire de défilement, un seul IntersectionObserver ; vraies données avec E2E_BASE_URL. Dans
 * un vrai navigateur : WCAG 2.2 AA dans les deux thèmes, aucun débordement de 320 à 1 440 px, le
 * titre jamais coupé, moins d'animations respecté, aucun décalage, console propre.
 */
const TITLE = "Voyez le risque avant d'acheter.";
const MARKETS = "Quatre marchés, une seule salle.";
const RISK = "Essayez le feu de risque.";
const WIDTHS = [320, 390, 768, 1280, 1440];
const QUICK_WHEEL_PX = 600;
const CAREFUL_WHEEL_PX = 240;
const WHEEL_PAUSE_MS = 60;
const WHOLE_PAGE_TIMEOUT_MS = 90_000;

async function scrollThrough(page: Page, stepPx = QUICK_WHEEL_PX): Promise<void> {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let position = 0; position < height; position += stepPx) {
    await page.mouse.wheel(0, stepPx);
    await page.waitForTimeout(WHEEL_PAUSE_MS);
  }
}

/** Fait défiler jusqu'à une progression donnée d'un étage épinglé. */
async function scrollStageTo(page: Page, stage: string, progress: number): Promise<void> {
  await page.evaluate(
    ([name, wanted]) => {
      const element = document.querySelector<HTMLElement>(`[data-stage='${name}']`);
      if (element === null) {
        throw new Error(`Étage introuvable : ${name}`);
      }
      const top = element.getBoundingClientRect().top + window.scrollY;
      const travel = element.offsetHeight - window.innerHeight;
      window.scrollTo(0, Math.round(top + travel * wanted));
    },
    [stage, progress] as const,
  );
  // Une image pour le gestionnaire de défilement, puis la fin des transitions
  await page.waitForTimeout(400);
}

/** La hauteur de chaque section de la page, par son titre. */
function sectionHeights(page: Page): Promise<Record<string, number>> {
  return page
    .locator("main section[aria-labelledby]")
    .evaluateAll((sections) =>
      Object.fromEntries(
        sections.map((section) => [
          section.getAttribute("aria-labelledby") ?? "",
          Math.round(section.getBoundingClientRect().height),
        ]),
      ),
    );
}

test.describe("page d'accueil scroll-chorégraphiée", () => {
  test("l'accueil ne lit le référentiel des sources qu'à l'approche du pied de page", async ({
    page,
  }) => {
    test.skip(!isAgainstRunningStack, "Vérifie les lectures sur la pile réelle.");
    await page.setViewportSize({ width: 390, height: 844 });
    const isSources = (url: string) => new URL(url).pathname === "/api/v1/market/public/sources";
    const isGlossary = (url: string) => new URL(url).pathname === "/api/v1/glossary";
    const requests: string[] = [];
    page.on("request", (request) => {
      if (isSources(request.url()) || isGlossary(request.url())) requests.push(request.url());
    });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: TITLE, exact: true, level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(requests).toHaveLength(0);

    // Le pied de page liste les sources officielles : une seule lecture, quand il approche
    await scrollThrough(page);
    await page.waitForLoadState("networkidle");
    await expect.poll(() => requests.filter(isSources).length).toBe(1);
  });

  test.describe.configure({ timeout: WHOLE_PAGE_TIMEOUT_MS });

  test.beforeEach(async ({ page }) => {
    if (!isAgainstRunningStack) {
      await mockHome(page);
    }
  });

  test("l'ouverture, puis l'étage des marchés et les bandes, sur les vrais chiffres", async ({
    page,
  }) => {
    const problems = collectConsoleProblems(page);
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
    const hero = page.getByRole("region", { name: TITLE });
    await expect(hero.getByRole("link", { name: "Commencer gratuitement" })).toHaveAttribute(
      "href",
      "/register",
    );
    await expect(hero.getByText("À quoi sert cette page :")).toBeVisible();
    // Le seul bouton plein porte la couleur de l'action, comme partout (EXT-244)
    await expect(hero.getByRole("link", { name: "Commencer gratuitement" })).toHaveCSS(
      "background-color",
      /rgb\((10, 27, 51|247, 244, 236)\)/,
    );
    // La recherche d'actif n'est pas sur les pages publiques (elle reste dans l'application)
    await expect(page.getByRole("combobox", { name: /Rechercher/ })).toHaveCount(0);
    // Le segment différé doit être monté avant de mesurer la hauteur à parcourir.
    await expect(page.getByRole("region", { name: MARKETS })).toBeAttached();
    await scrollThrough(page);

    await expect(page.getByRole("heading", { level: 2, name: RISK })).toBeAttached();
    const markets = page.getByRole("region", { name: MARKETS });
    await expect(markets.getByRole("listitem")).toHaveCount(4);
    await expect(markets.getByRole("listitem").first()).toContainText(/\d\s*instruments/);
    await expect(page.getByRole("region", { name: "Questions fréquentes" })).toBeVisible();
    // L'avertissement est discret, dans le pied de page (NFR-10, ADR-033 D8)
    await expect(page.getByRole("note")).toHaveCount(0);
    await expect(page.getByRole("contentinfo")).toContainText("aucun conseil en investissement");
    // Tout ce qui devait apparaître au-dessus de l'écran est apparu, même arrivé après ses
    // données : avant le 13/11/2026, la carte d'un indice et les zones de « Économie » restaient
    // à opacité 0 (EXT-92)
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            [...document.querySelectorAll("[data-rev]:not([data-in])")].filter(
              (element) => element.getBoundingClientRect().bottom < 0,
            ).length,
        ),
      )
      .toBe(0);
    expect(problems).toEqual([]);
  });

  test(`WCAG 2.2 AA sur toute la page (thème fixe de l'espace, EXT-88)`, async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
    expect((await analyzeAccessibility(page)).violations).toEqual([]);

    // Tout révélé, chaque étage à mi-course : les lignes éteintes gardent 4,5:1
    await scrollThrough(page);
    for (const [stage, progress] of [
      ["product", 0.55],
      ["markets", 0.1],
      ["tunisia", 0.8],
      ["reveal", 1],
    ] as const) {
      await scrollStageTo(page, stage, progress);
      expect((await analyzeAccessibility(page)).violations, stage).toEqual([]);
    }
  });

  for (const isSignedIn of [false, true]) {
    test(`la barre selon la connexion, ${isSignedIn ? "connecté" : "visiteur"}, à toutes les largeurs (EXT-98)`, async ({
      page,
    }) => {
      if (isSignedIn) {
        await openAdminSession(page);
      }
      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto("/");
        const bar = page.getByRole("banner");
        const main = isSignedIn
          ? bar.getByRole("link", { name: "Ouvrir le simulateur" })
          : bar.getByRole("link", { name: "Commencer gratuitement" });
        await expect(main, `${String(width)} px`).toBeInViewport({ ratio: 1 });
        await expect(main).toHaveAttribute("href", isSignedIn ? "/dashboard" : "/register");
        if (isSignedIn) {
          await expect(bar.getByRole("button", { name: /^Mon compte/ })).toBeInViewport({
            ratio: 1,
          });
          await expect(bar.getByRole("link", { name: "Commencer gratuitement" })).toHaveCount(0);
          await expect(bar.getByRole("link", { name: "Se connecter" })).toHaveCount(0);
        } else {
          await expect(bar.getByRole("link", { name: "Ouvrir le simulateur" })).toHaveCount(0);
        }
        // Toujours là après le défilement : la barre reste en haut de l'écran
        await page.mouse.wheel(0, 2400);
        await expect(main, `${String(width)} px, après défilement`).toBeInViewport({ ratio: 1 });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${String(width)} px : aucun débordement`).toBe(0);
      }
    });
  }

  for (const width of WIDTHS) {
    test(`${String(width)} px : aucun débordement, le titre jamais coupé`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      const title = await page.getByRole("heading", { level: 1 }).evaluate((heading) => {
        const range = document.createRange();
        range.selectNodeContents(heading);
        const box = range.getBoundingClientRect();
        return { left: box.left, right: box.right, lines: range.getClientRects().length };
      });
      expect(title.left).toBeGreaterThanOrEqual(0);
      expect(title.right).toBeLessThanOrEqual(width);
      await scrollThrough(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });
  }

  test("le défilement anime l'étage des marchés : lignes allumées", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();

    const markets = page.locator("[data-stage='markets']");
    // La suite de la page arrive dans son propre script (ADR-063 D10)
    await expect(markets).toBeAttached();
    await scrollStageTo(page, "markets", 0.1);
    await expect(markets).toHaveAttribute("data-lit", "1");
    await scrollStageTo(page, "markets", 0.6);
    await expect(markets).toHaveAttribute("data-lit", "3");
    await scrollStageTo(page, "markets", 1);
    await expect(markets).toHaveAttribute("data-lit", "4");
    // La photo de l'étage est vraiment décodée et affichée (EXT-90), pas seulement déclarée
    const photo = markets.getByRole("img", { name: /parquet du New York Stock Exchange/ });
    await expect
      .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
  });

  test("le défilement approche la capture en trois étapes, puis ouvre la vidéo de fin (ADR-116)", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("region", { name: MARKETS })).toBeAttached();
    const product = page.locator("[data-stage='product']");
    for (const [progress, step] of [
      [0.25, "1"],
      [0.55, "2"],
      [0.95, "3"],
    ] as const) {
      await scrollStageTo(page, "product", progress);
      await expect(product).toHaveAttribute("data-lit", step);
    }
    await scrollStageTo(page, "reveal", 1);
    const closing = page.locator("[data-stage='reveal']");
    await expect(closing).toHaveAttribute("style", /--p: (1\.0000|0\.99)/);
    await expect(closing.getByRole("link", { name: "Commencer gratuitement" })).toBeInViewport();
  });

  test("avec moins d'animations : ni épinglage ni mots découpés", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
    await page.waitForLoadState("networkidle");

    await expect(page.locator(".d-word")).toHaveCount(0);
    await expect(page.locator("html")).not.toHaveAttribute("data-choreography", /.*/);
    await expect(page.locator("video")).toHaveCount(0);
    // Chaque étage a la hauteur de son contenu : rien n'est épinglé
    const stages = await page.locator("[data-stage]").evaluateAll((elements) =>
      elements.map((element) => {
        const pin = element.firstElementChild as HTMLElement;
        return element.getBoundingClientRect().height - pin.getBoundingClientRect().height;
      }),
    );
    expect(stages).toEqual([0, 0, 0, 0]);
    await expect(
      page.getByRole("region", { name: MARKETS }).getByRole("listitem").last(),
    ).toHaveCSS("color", "rgb(255, 255, 255)");
  });

  test("« Quatre marchés » : chaque chiffre s'explique quand on le clique, jamais au survol", async ({
    page,
  }) => {
    await page.goto("/");
    const section = page.getByRole("region", { name: MARKETS });
    const question = section.getByRole("button", { name: /Actions : d'où vient ce chiffre \?$/ });
    await question.scrollIntoViewIfNeeded();
    const card = page.getByRole("dialog");

    await question.hover();
    await expect(card).toBeHidden();
    await question.click();
    await expect(card).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(card).toBeHidden();
    await expect(question).toBeFocused();
  });

  test("au clavier : une question de la FAQ s'ouvre à Entrée", async ({ page }) => {
    await page.goto("/");
    const faq = page.getByRole("region", { name: "Questions fréquentes" });
    const question = faq.getByText(/Est-ce vraiment gratuit/);
    await question.focus();
    await page.keyboard.press("Enter");
    await expect(faq.locator("details").first()).toHaveAttribute("open", "");
    await expect(faq).toContainText("0 €, sans carte bancaire");
  });

  test("le crédit de la vidéo reste sur la page des sources", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Lam Bill")).toHaveCount(0);

    await page.goto("/sources#credits");
    await expect(page.getByRole("link", { name: "Lam Bill, sur Pexels" })).toBeVisible();
  });

  test("aucun décalage ni tâche longue pendant le défilement de toute la page", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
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
    test(`${String(width)} px : l'ouverture ne bouge pas à l'arrivée des polices et des chiffres`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 823 });
      await watchLoadShifts(page);
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
      await page.waitForLoadState("networkidle");

      expect(await loadShift(page)).toBe(0);
    });
  }

  for (const width of [1440, 390]) {
    test(`réseau lent, ${String(width)} px : aucune section ne change de hauteur à l'arrivée des données`, async ({
      page,
    }) => {
      let answerRequests: () => void = () => undefined;
      const slowNetwork = new Promise<void>((resolve) => {
        answerRequests = resolve;
      });
      await page.route(/\/api\/v1\//, async (route) => {
        await slowNetwork;
        await route.fallback();
      });
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
      // La suite de la page arrive dans son propre script (ADR-063 D10), puis ses données
      await expect(page.getByRole("region", { name: "Questions fréquentes" })).toBeAttached();
      // Les polices d'abord : leur arrivée a son propre test (ci-dessus) ; sur une machine chargée,
      // elles arrivaient entre les deux mesures et changeaient la hauteur des sections (16/11)
      await page.evaluate(() => document.fonts.ready);

      const whileLoading = await sectionHeights(page);
      answerRequests();
      await page.waitForLoadState("networkidle");
      await expect(
        page.getByRole("region", { name: MARKETS }).getByRole("listitem").first(),
      ).toContainText(/\d\s*instruments/);

      expect(await sectionHeights(page)).toEqual(whileLoading);
    });
  }
});
