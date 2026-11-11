import { mkdir } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

import { settleAnimations } from "./accessibility";
import { isAgainstRunningStack, signIn } from "./session";

/**
 * Captures du guide utilisateur (docs/guide-utilisateur.md), avec l'histoire de `task seed` : chaque
 * écran montre de vraies données. À la demande, sur la plateforme démarrée :
 * `GUIDE_CAPTURES=1 GUIDE_CAPTURES_FOLDER=<brutes>/ task test:e2e:stack -- e2e/guide-captures.spec.ts`,
 * puis `docs/captures/guide/webp_from_jpeg.py <brutes>` pour les convertir en WebP versionnés.
 */
const FOLDER = process.env.GUIDE_CAPTURES_FOLDER ?? "test-results/guide/";
const THEME = process.env.GUIDE_CAPTURES_THEME ?? "dark";
const SCREEN_WIDTH = Number(process.env.GUIDE_CAPTURES_WIDTH ?? 1440);
const SCREEN_HEIGHT = SCREEN_WIDTH > 500 ? 900 : 844;
const CAPTURE_TIMEOUT_MS = 6 * 60_000;

async function shoot(page: Page, name: string): Promise<void> {
  await page.waitForLoadState("networkidle");
  await settleAnimations(page);
  await page.screenshot({
    path: `${FOLDER}${name}.jpg`,
    type: "jpeg",
    quality: 80,
    fullPage: true,
    animations: "disabled",
  });
}

async function open(page: Page, path: string, name: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await shoot(page, name);
}

async function setTheme(page: Page): Promise<void> {
  const current = await page.evaluate(() => document.documentElement.dataset.theme);
  const toggle = page.getByRole("button", { name: /Passer au thème/ }).first();
  // Sur un téléphone, le bouton est dans le menu du compte : le thème reste celui du compte
  if (current !== THEME && (await toggle.isVisible())) {
    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", THEME);
  }
}

test.describe("captures du guide utilisateur", () => {
  test.skip(
    !isAgainstRunningStack || process.env.GUIDE_CAPTURES === undefined,
    "À la demande : GUIDE_CAPTURES=1 sur la plateforme démarrée.",
  );
  test.use({ viewport: { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } });

  test("un visiteur", async ({ page }) => {
    test.setTimeout(CAPTURE_TIMEOUT_MS);
    await mkdir(FOLDER, { recursive: true });
    await page.goto("/about");
    await setTheme(page);
    await open(page, "/markets", "01-marches-visiteur");
    await open(page, "/learn", "02-apprendre");
    await open(page, "/sources", "03-sources");
  });

  test("un client", async ({ page }) => {
    test.setTimeout(CAPTURE_TIMEOUT_MS);
    await signIn(page, "debutant@floorlight.test");
    await setTheme(page);
    await open(page, "/dashboard", "10-tableau-de-bord");
    await open(page, "/markets", "11-marches");
    await open(page, "/markets/KO", "12-fiche-action");
    await open(page, "/markets/UST-2031", "13-fiche-obligation");
    await open(page, "/trade?symbol=KO", "14-trader");
    await open(page, "/portfolios", "15-portefeuilles");
    await page
      .getByRole("link", { name: /Mes premiers pas/ })
      .first()
      .click();
    await expect(page.getByRole("heading", { level: 1, name: /Mes premiers pas/ })).toBeVisible();
    await shoot(page, "16-portefeuille");
    await open(page, "/transactions", "17-historique");
    await open(page, "/strategies", "18-strategies");
    await open(page, "/ai-agent", "19-agent");
    await open(page, "/my-analyses", "20-mes-analyses");
    await open(page, "/academy", "21-academie");
    await open(page, "/academy/progress", "22-progression");
    await open(page, "/academy/scenarios", "23-scenarios");
    await open(page, "/academy/advanced-strategies", "24-strategies-avancees");
    await open(page, "/arena", "25-arene");
    await page.goto("/arena");
    const board = page.getByRole("region", { name: "Concours de la promotion" }).first();
    await board.getByRole("link").first().click();
    await expect(page.getByRole("table", { name: "Classement" })).toBeVisible();
    await shoot(page, "26-classement");
    await open(page, "/profile", "27-profil");
  });

  test("un analyste", async ({ page }) => {
    test.setTimeout(CAPTURE_TIMEOUT_MS);
    await signIn(page, "analyste@floorlight.test");
    await setTheme(page);
    await page.goto("/my-analyses");
    const saved = page.getByRole("table", { name: "Mes stress tests" });
    await saved.getByRole("link", { name: "Hausse des taux", exact: true }).first().click();
    await expect(page.getByRole("region", { name: "Banque conventionnelle C" })).toBeVisible();
    await shoot(page, "30-stress-test");
    await page.goto("/actuarial?onglet=margins");
    await page.getByLabel("Tarif mesuré").selectOption({ label: "Tarif par arbres de décision" });
    await page.getByLabel("Produit mesuré").selectOption({ label: "Auto sans chargement" });
    await expect(page.getByText("Produit déficitaire")).toBeVisible({ timeout: 60_000 });
    await shoot(page, "31-marges");
    await open(page, "/actuarial?onglet=pricing", "32-tarification");
    await open(page, "/actuarial?onglet=reserving", "33-provisions");
  });

  test("un administrateur", async ({ page }) => {
    test.setTimeout(CAPTURE_TIMEOUT_MS);
    await signIn(page, "admin@floorlight.test");
    await setTheme(page);
    await open(page, "/dashboard", "40-tableau-de-bord-admin");
    await open(page, "/admin/users", "41-utilisateurs");
    await open(page, "/admin/market-data", "42-donnees-de-marche");
    await open(page, "/admin/simulation-settings", "43-parametres");
    await open(page, "/admin/results", "44-resultats");
    await open(page, "/admin/statistics", "45-statistiques");
    await open(page, "/admin/supervision", "46-supervision");
    await open(page, "/admin/audit-log", "47-journal-d-audit");
    await open(page, "/admin/ai-models", "48-modeles-ia");
    await open(page, "/stress-testing/scenarios-and-thresholds", "49-scenarios-de-stress");
    await open(page, "/admin/learning-content", "50-contenus");
  });
});
