import { expect, type Page, test } from "@playwright/test";

import { marketOrder } from "./orders";
import {
  ADMIN_ACCOUNT,
  collectConsoleProblems,
  isAgainstRunningStack,
  signIn,
  signInAsNewClient,
} from "./session";

/**
 * Chaque écran sur la vraie plateforme, dans ses trois états (CLAUDE.md §12) : avec des données,
 * vide, et quand l'API refuse de répondre. La console doit rester muette ; `screens.spec.ts` couvre
 * l'accessibilité et les animations des mêmes écrans.
 */
const PUBLIC_SCREENS = [
  "/",
  "/discover",
  "/discover/trading-floor",
  "/markets",
  "/markets/UST-2031",
  "/learn",
  "/sources",
  "/about",
  "/login",
  "/register",
  "/forgot-password",
];
const CLIENT_SCREENS = [
  "/dashboard",
  "/markets",
  "/markets/KO",
  "/trade?symbol=KO",
  "/portfolios",
  "/transactions",
  "/strategies",
  "/my-analyses",
  "/ai-agent",
  "/academy",
  "/academy/progress",
  "/academy/advanced-strategies",
  "/academy/scenarios",
  "/arena",
  "/arena?onglet=defis",
  "/profile",
];
const ADMIN_SCREENS = [
  "/admin/users",
  "/admin/market-data",
  "/admin/simulation-settings",
  "/admin/market-scenarios",
  "/admin/results",
  "/admin/statistics",
  "/admin/statistics?onglet=arene",
  "/admin/learning-content",
  "/admin/ai-models",
  "/admin/ai-data",
  "/stress-testing/scenarios-and-thresholds",
  "/stress-testing",
  "/actuarial",
  "/academy/learners",
  "/admin/supervision",
  "/admin/audit-log",
];
const SCREEN_TIMEOUT_MS = 20_000;
const JOURNEY_TIMEOUT_MS = 5 * 60_000;
const SERVICE_UNAVAILABLE = 503;
/** La session reste ouverte : seules les données de l'écran tombent en panne. */
const SESSION_ROUTES = /^\/api\/v1\/(auth\/.+|me)$/;

/** Un client avec un vrai portefeuille et une position : aucune donnée préchargée n'est requise. */
async function signInAsClientWithPosition(page: Page): Promise<void> {
  await signInAsNewClient(page, "etats");
  await page.goto("/portfolios");
  await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
  const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
  await opening.getByLabel("Nom").fill("États");
  await opening.getByRole("button", { name: "Ouvrir" }).click();
  await expect(opening).toBeHidden();
  await marketOrder(page, "Acheter", "KO", "5");
}

async function openScreen(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({
    timeout: SCREEN_TIMEOUT_MS,
  });
  await page.waitForLoadState("networkidle", { timeout: SCREEN_TIMEOUT_MS });
}

/** Ouvre chaque écran ; rend ce que la console a dit, écran par écran. */
async function visit(page: Page, paths: string[]): Promise<string[]> {
  const console = collectConsoleProblems(page);
  const findings: string[] = [];
  for (const path of paths) {
    console.length = 0;
    await openScreen(page, path);
    const failures = page.getByRole("alert").filter({ hasText: "Impossible d'afficher" });
    if ((await failures.count()) > 0) {
      findings.push(`${path} : données indisponibles à l'écran`);
    }
    findings.push(...console.map((problem) => `${path} : ${problem}`));
  }
  return findings;
}

async function makeDataUnavailable(page: Page): Promise<void> {
  await page.route("**/api/v1/**", async (route) => {
    if (SESSION_ROUTES.test(new URL(route.request().url()).pathname)) {
      await route.fallback();
      return;
    }
    await route.fulfill({
      status: SERVICE_UNAVAILABLE,
      contentType: "application/problem+json",
      body: JSON.stringify({
        status: SERVICE_UNAVAILABLE,
        code: "UNAVAILABLE",
        detail: "Service indisponible",
      }),
    });
  });
}

/** Sans ses données, un écran le dit : jamais de page blanche, jamais d'exception. */
async function visitWithoutData(page: Page, paths: string[]): Promise<string[]> {
  const exceptions: string[] = [];
  page.on("pageerror", (error) => {
    exceptions.push(error.message);
  });
  await makeDataUnavailable(page);
  const findings: string[] = [];
  for (const path of paths) {
    exceptions.length = 0;
    await page.goto(path);
    const heading = page.getByRole("heading", { level: 1 }).first();
    const explained = page.getByRole("alert").or(page.getByRole("button", { name: /Réessayer/ }));
    await expect(heading.or(explained).first()).toBeVisible({ timeout: SCREEN_TIMEOUT_MS });
    await expect
      .poll(() => explained.count(), { timeout: SCREEN_TIMEOUT_MS })
      .toBeGreaterThan(0)
      .catch(() => findings.push(`${path} : aucune explication de la panne`));
    findings.push(...exceptions.map((message) => `${path} : exception ${message}`));
  }
  return findings;
}

test.describe("états de chaque écran, sur la vraie plateforme", () => {
  test.skip(!isAgainstRunningStack, "Plateforme démarrée seulement : task test:e2e:stack.");
  test.setTimeout(JOURNEY_TIMEOUT_MS);

  test("visiteur : chaque écran public, console muette", async ({ page }) => {
    expect(await visit(page, PUBLIC_SCREENS)).toEqual([]);
  });

  test("client avec des données : chaque écran, console muette", async ({ page }) => {
    await signInAsClientWithPosition(page);
    expect(await visit(page, CLIENT_SCREENS)).toEqual([]);
  });

  test("nouveau client, sans données : chaque écran, console muette", async ({ page }) => {
    await signInAsNewClient(page, "etats");
    expect(await visit(page, CLIENT_SCREENS)).toEqual([]);
  });

  test("administrateur : chaque écran, console muette", ADMIN_ACCOUNT, async ({ page }) => {
    await signIn(page, "admin@floorlight.test");
    expect(await visit(page, ADMIN_SCREENS)).toEqual([]);
  });

  test("données indisponibles : chaque écran le dit", async ({ page }) => {
    await signInAsNewClient(page, "panne");
    // Le profil ne lit que la session, gardée ouverte ici : il n'a aucune panne à expliquer
    const screens = CLIENT_SCREENS.filter((path) => path !== "/profile");
    expect(await visitWithoutData(page, screens)).toEqual([]);
  });
});
