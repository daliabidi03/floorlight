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

const TRADING_FLOOR_PATH = "/discover/trading-floor";

/**
 * « Comment fonctionne une salle de marché » (ADR-015, ADR-022 D3) : le récit en chapitres, chaque démonstration alimentée par
 * l'API (réelle avec E2E_BASE_URL), le clavier, la préférence « moins d'animations », et dans un
 * vrai navigateur : aucun décalage ni tâche longue de plus de 50 ms de processeur pendant le
 * défilement de toute la page, aucun débordement sur mobile, console propre.
 */
const CHAPTER_TITLES = [
  "Le prix",
  "L'ordre",
  "Le risque",
  "L'apprentissage",
  "L'IA et l'explicabilité",
  "Les banques sous stress et l'assurance",
  "Sous le capot",
];
/** Pas de la molette : un visiteur pressé (chaque chapitre approche et charge), ou attentif. */
const QUICK_WHEEL_PX = 600;
const CAREFUL_WHEEL_PX = 240;
const WHEEL_PAUSE_MS = 60;
/** La page entière, chapitres chargés : plus longue à parcourir qu'un écran. */
const WHOLE_PAGE_TIMEOUT_MS = 60_000;

/** Hauteur de la page, relue à chaque pas : elle grandit pendant le défilement. */
async function pageHeight(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollHeight);
}

/**
 * Fait défiler toute la page à la molette, comme un visiteur. Les chapitres 01 à 07 arrivent après
 * l'ouverture, dans un fichier à part : on les attend avant de partir, et la hauteur se relit à
 * chaque pas (mesurée une seule fois au départ, elle laissait des chapitres jamais approchés).
 */
async function scrollThrough(page: Page, stepPx = QUICK_WHEEL_PX): Promise<void> {
  await page.getByRole("region", { name: "Sous le capot" }).waitFor({ state: "attached" });
  for (let position = 0; position < (await pageHeight(page)); position += stepPx) {
    await page.mouse.wheel(0, stepPx);
    await page.waitForTimeout(WHEEL_PAUSE_MS);
  }
}

test.describe("le récit de la salle de marché", () => {
  test.describe.configure({ timeout: WHOLE_PAGE_TIMEOUT_MS });

  test.beforeEach(async ({ page }) => {
    if (!isAgainstRunningStack) {
      await mockHome(page);
    }
  });

  test("raconte la salle de marché en sept chapitres, chacun avec sa démonstration réelle", async ({
    page,
  }) => {
    const problems = collectConsoleProblems(page);
    await page.goto(TRADING_FLOOR_PATH);

    await expect(
      page.getByRole("heading", { level: 1, name: "Comment fonctionne une salle de marché" }),
    ).toBeVisible();
    for (const title of CHAPTER_TITLES) {
      await expect(page.getByRole("heading", { level: 2, name: title })).toBeAttached();
    }
    await scrollThrough(page);

    const price = page.getByRole("region", { name: "Le prix" });
    await expect(price.getByText(/% par an/).first()).toBeVisible();
    const stages = page.getByRole("list", { name: "Étapes de l'ordre" });
    await expect(stages.getByText(/exécuté à \d/)).toBeVisible({ timeout: 10_000 });
    await expect(stages.getByText(/P&L latent/)).toBeVisible();
    const risk = page.getByRole("region", { name: "Le risque" });
    await expect(risk.getByText(/Feu (vert|orange|rouge) · score \d+ sur 100/)).toBeVisible();
    const engine = page.getByRole("region", { name: "Sous le capot" });
    await expect(engine.getByRole("list", { name: "État des services" })).toBeVisible();
    // Le pied de page renvoie aux sources, qui ont leur page (ADR-029 D4). Les chapitres font
    // grandir la page pendant le défilement doux, qui peut finir avant le bas réel sur une machine
    // chargée : on y retourne jusqu'à ce que le défilement soit posé
    const dataOrigin = page.getByRole("contentinfo").getByRole("link", {
      name: "Sources et méthodologie",
    });
    await expect(async () => {
      await dataOrigin.scrollIntoViewIfNeeded();
      await expect(dataOrigin).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await expect(dataOrigin).toHaveAttribute("href", "/sources");
    expect(problems).toEqual([]);
  });

  for (const variant of THEME_VARIANTS) {
    test(`WCAG 2.2 AA sur toute la page, chapitres chargés — thème ${variant.name}`, async ({
      page,
    }) => {
      await usePreferences(page, variant);
      await page.goto(TRADING_FLOOR_PATH);
      await scrollThrough(page);
      await expect(
        page.getByRole("list", { name: "Étapes de l'ordre" }).getByText(/P&L latent/),
      ).toBeVisible({ timeout: 10_000 });
      // Tout est chargé ; l'analyse se fait depuis le haut, où l'en-tête collant ne cache rien (là
      // où la molette s'arrête, il peut couvrir les premiers liens du pied de page : sur la CI, axe
      // les comptait alors comme des cibles trop petites). Retour en haut à la molette : le
      // défilement doux de la page reprendrait la main sur un simple `scrollTo`
      await expect(async () => {
        await page.mouse.wheel(0, -(await pageHeight(page)));
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
      }).toPass({ timeout: 15_000 });

      expect((await analyzeAccessibility(page)).violations).toEqual([]);
    });
  }

  test("au clavier : le sommaire mène au chapitre, les curseurs et le bouton répondent", async ({
    page,
  }) => {
    await page.goto(TRADING_FLOOR_PATH);
    await page
      .getByRole("navigation", { name: "Sommaire" })
      .getByRole("link", { name: /Le risque/ })
      .press("Enter");
    await expect(page).toHaveURL(/#le-risque$/);
    await expect(page.getByRole("heading", { level: 2, name: "Le risque" })).toBeInViewport();

    const volatility = page.getByRole("slider", { name: "Volatilité annuelle" });
    await volatility.focus();
    await page.keyboard.press("ArrowRight");
    await expect(volatility).toHaveAttribute("aria-valuetext", "21 %");

    const quantity = page.getByRole("slider", { name: "Quantité à acheter" });
    await quantity.focus();
    await page.keyboard.press("End");
    await expect(quantity).toHaveAttribute("aria-valuetext", "1000 actions");
    // Le bouton attend la trajectoire du prix, lue à l'approche du chapitre : désactivé jusque-là,
    // il ne peut pas prendre le focus
    await expect(page.getByRole("button", { name: "Passer l'ordre" })).toBeEnabled();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Passer l'ordre" })).toBeFocused();
  });

  test("une adresse partagée vers un chapitre y mène, même si les chapitres arrivent après", async ({
    page,
  }) => {
    // Les chapitres 01 à 07 sont un fichier à part : on le retarde pour arriver avant eux
    await page.route(/HomeStory-.*\.js$/, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await route.continue();
    });
    await page.goto(`${TRADING_FLOOR_PATH}#le-risque");

    await expect(page.getByRole("heading", { level: 2, name: "Le risque" })).toBeInViewport();
    await expect(page.locator("#le-risque")).toBeFocused();
  });

  test("aucun décalage ni tâche longue pendant le défilement de toute la page", async ({
    page,
  }) => {
    await page.goto(TRADING_FLOOR_PATH);
    await expect(
      page.getByRole("heading", { level: 1, name: "Comment fonctionne une salle de marché" }),
    ).toBeVisible();
    await page.waitForLoadState("networkidle");
    await startRenderingWatch(page);
    const trace = await startMainThreadTrace(page);

    await scrollThrough(page, CAREFUL_WHEEL_PX);

    const tasks = await stopMainThreadTrace(trace);
    const report = await renderingReport(page);
    expect(pageLongTasks(tasks), JSON.stringify(tasks)).toEqual([]);
    expect(report.layoutShift, report.shiftedElements.join(" | ")).toBe(0);
  });

  test("une formule ne bouge pas quand ses polices arrivent après elle", async ({ page }) => {
    // Défaut trouvé le 31/10/2026 : montrée avant ses polices, la formule bougeait à leur arrivée.
    // Les polices sont retenues jusqu'à ce que la formule soit à l'écran, comme sur un réseau lent.
    let releaseFonts: () => void = () => undefined;
    const fontsReleased = new Promise<void>((resolve) => {
      releaseFonts = resolve;
    });
    await page.route(/KaTeX_[^/]*\.woff2$/, async (route) => {
      await fontsReleased;
      await route.continue();
    });
    await page.goto(`${TRADING_FLOOR_PATH}#le-prix");
    // Le texte simple, ou la formule dessinée : ce qui est montré à cet endroit
    const formula = page.locator("#le-prix").getByText(/exp\(/).filter({ visible: true }).first();
    await formula.scrollIntoViewIfNeeded();
    await startRenderingWatch(page);

    releaseFonts();
    await expect(page.locator("#le-prix .katex-html")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    const report = await renderingReport(page);
    expect(report.layoutShift, report.shiftedElements.join(" | ")).toBe(0);
    // La place réservée suffit : la formule tient dans son cadre, sans défilement vertical
    const fitsItsFrame = await page.locator("#le-prix .katex-display").evaluate((display) => {
      const frame = display.parentElement?.parentElement;
      return frame !== null && frame !== undefined && frame.scrollHeight <= frame.clientHeight;
    });
    expect(fitsItsFrame).toBe(true);
  });

  test("défilement doux ; avec moins d'animations, ni défilement doux ni mouvement", async ({
    page,
  }) => {
    await page.goto(TRADING_FLOOR_PATH);
    await expect(page.locator("html")).toHaveClass(/lenis/);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await expect(
      page.getByRole("heading", { level: 1, name: "Comment fonctionne une salle de marché" }),
    ).toBeVisible();
    await expect(page.locator("html")).not.toHaveClass(/lenis/);
    await page.getByRole("heading", { level: 2, name: "Le prix" }).scrollIntoViewIfNeeded();
    // Les grands numéros ne glissent plus ; la trajectoire est entière dès son arrivée
    const number = page.locator("#le-prix .chapter-number").locator("..");
    await expect(number).toHaveCSS("transform", "none");
    await expect(
      page.getByRole("region", { name: "Le prix" }).getByText("Jour 120 sur 120", { exact: false }),
    ).toBeVisible();
  });

  test("sur un petit mobile, la page tient dans la largeur de l'écran", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(TRADING_FLOOR_PATH);
    await scrollThrough(page);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
