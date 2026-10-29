import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { isAgainstRunningStack, signIn, signInAsNewClient } from "./session";

/**
 * Captures du design (feuille de route, étape 2) : les écrans clés, en sombre et en clair, avant et
 * après la refonte visuelle. Lancé à la demande sur la plateforme démarrée, places ouvertes :
 * `DESIGN_CAPTURES=avant task test:e2e:stack -- e2e/design-captures.spec.ts`.
 * Les fichiers vont dans `docs/captures/design/<avant|apres>/` (JPEG, 1 280 × 800).
 */
const SERIES = process.env.DESIGN_CAPTURES;
// fileURLToPath : le chemin du dépôt contient une espace (« faculte projet »), encodée dans l'URL
const FOLDER = fileURLToPath(
  new URL(`../../../docs/captures/design/${SERIES ?? "aucune"}/`, import.meta.url),
);
const THEMES = ["sombre", "clair"] as const;
type Theme = (typeof THEMES)[number];

/** Un portefeuille dans les quatre classes d'actifs : chaque écran montre de vraies données. */
const PURCHASES = [
  { symbol: "KO", quantity: "40" },
  { symbol: "UST-2031", quantity: "50" },
  { symbol: "GC", quantity: "2" },
  { symbol: "EURUSD", quantity: "5000" },
];

async function setTheme(page: Page, theme: Theme) {
  const wanted = theme === "sombre" ? "dark" : "light";
  const current = await page.evaluate(() => document.documentElement.dataset.theme);
  if (current !== wanted) {
    await page
      .getByRole("button", {
        name: wanted === "dark" ? "Passer au thème sombre" : "Passer au thème clair",
      })
      .first()
      .click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", wanted);
  }
}

async function capture(page: Page, name: string, path: string, ready: () => Promise<void>) {
  for (const theme of THEMES) {
    await page.goto(path);
    // Écran prêt d'abord : le profil relu (thème enregistré) ne doit pas défaire la bascule
    await ready();
    await page.waitForLoadState("networkidle");
    await setTheme(page, theme);
    await page.screenshot({
      path: `${FOLDER}${name}-${theme}.jpg`,
      type: "jpeg",
      quality: 80,
      animations: "disabled",
    });
  }
}

async function heading(page: Page) {
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
}

test.describe("captures du design", () => {
  test.skip(
    !isAgainstRunningStack || SERIES === undefined,
    "À la demande : DESIGN_CAPTURES=avant|apres sur la plateforme démarrée.",
  );
  test.use({ viewport: { width: 1280, height: 800 } });

  test("écrans publics", async ({ page }) => {
    await mkdir(FOLDER, { recursive: true });
    await capture(page, "accueil", "/", () => heading(page));
    await capture(page, "connexion", "/login", () => heading(page));
    await capture(page, "design", "/design", () => heading(page));
  });

  test("écrans d'un client qui a un portefeuille", async ({ page }) => {
    test.setTimeout(180_000);
    await mkdir(FOLDER, { recursive: true });
    await signInAsNewClient(page, "design");
    await page.goto("/portfolios");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Démonstration");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Démonstration" })).toBeVisible();
    const portfolioPath = new URL(page.url()).pathname;
    for (const purchase of PURCHASES) {
      await page.goto(`/trade?symbol=${purchase.symbol}`);
      await page.getByLabel("Quantité", { exact: true }).fill(purchase.quantity);
      await page
        .getByRole("button", { name: `Acheter ${purchase.quantity} ${purchase.symbol}` })
        .click();
      await expect(
        page
          .getByRole("status")
          .filter({ hasText: /Ordre exécuté|Ordre en attente/ })
          .last(),
      ).toBeVisible();
    }

    await capture(page, "tableau-de-bord", "/dashboard", () => heading(page));
    await capture(page, "marches", "/markets", () => heading(page));
    await capture(page, "fiche-actif", "/markets/KO", () => heading(page));
    await capture(page, "trader", "/trade?symbol=KO", () => heading(page));
    await capture(page, "portefeuilles", "/portfolios", () => heading(page));
    await capture(page, "portefeuille", portfolioPath, async () => {
      await heading(page);
      await expect(page.getByRole("table", { name: "Positions ouvertes" })).toBeVisible();
    });
    await capture(page, "historique", "/transactions", () => heading(page));
    await capture(page, "profil", "/profile", () => heading(page));
    await capture(page, "mes-analyses", "/my-analyses", () => heading(page));
  });

  test("écrans d'administration @admin", async ({ page }) => {
    test.setTimeout(120_000);
    await mkdir(FOLDER, { recursive: true });
    await signIn(page, "admin@floorlight.test");
    await capture(page, "admin-utilisateurs", "/admin/users", () => heading(page));
    await capture(page, "admin-donnees-marche", "/admin/market-data", () => heading(page));
    await capture(page, "admin-parametres", "/admin/simulation-settings", () => heading(page));
    await capture(page, "admin-supervision", "/admin/supervision", () => heading(page));
    await capture(page, "admin-audit", "/admin/audit-log", () => heading(page));
  });
});
