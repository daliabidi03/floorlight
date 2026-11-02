import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { isAgainstRunningStack, signIn, signInAsNewClient } from "./session";

/**
 * Captures du rapport technique et de la présentation (docs/rapport/) : le parcours d'un client
 * de l'inscription au portefeuille, le laboratoire et l'administration, sur la plateforme démarrée.
 * À la demande : `REPORT_CAPTURES=1 task test:e2e:stack -- e2e/report-captures.spec.ts`.
 * Les fichiers vont dans `docs/rapport/captures/` (JPEG, 1 280 × 800, thème sombre ; quelques
 * écrans aussi en clair).
 */
const FOLDER = fileURLToPath(new URL("../../../docs/rapport/captures/", import.meta.url));

/** Un portefeuille dans les quatre classes d'actifs : chaque écran montre de vraies données. */
const PURCHASES = [
  { symbol: "KO", quantity: "40" },
  { symbol: "UST-2031", quantity: "50" },
  { symbol: "GC", quantity: "2" },
  { symbol: "EURUSD", quantity: "5000" },
];
const BACKTEST_TIMEOUT_MS = 90_000;
const ORDER_TIMEOUT_MS = 30_000;

async function switchTheme(page: Page, theme: "dark" | "light") {
  const current = await page.evaluate(() => document.documentElement.dataset.theme);
  if (current !== theme) {
    await page
      .getByRole("button", {
        name: theme === "dark" ? "Passer au thème sombre" : "Passer au thème clair",
      })
      .first()
      .click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  }
}

async function shoot(page: Page, name: string, theme: "dark" | "light" = "dark") {
  await page.waitForLoadState("networkidle");
  await switchTheme(page, theme);
  await page.screenshot({
    path: `${FOLDER}${name}.jpg`,
    type: "jpeg",
    quality: 78,
    animations: "disabled",
  });
}

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
}

test.describe("captures du rapport", () => {
  test.skip(
    !isAgainstRunningStack || process.env.REPORT_CAPTURES === undefined,
    "À la demande : REPORT_CAPTURES=1 sur la plateforme démarrée.",
  );
  test.use({ viewport: { width: 1280, height: 800 } });

  test("pages publiques", async ({ page }) => {
    await mkdir(FOLDER, { recursive: true });
    await open(page, "/");
    await shoot(page, "01-accueil");
    await shoot(page, "01-accueil-clair", "light");
    await open(page, "/discover");
    await shoot(page, "02-decouvrir");
    await open(page, "/register");
    await shoot(page, "03-inscription");
    await open(page, "/login");
    await shoot(page, "04-connexion");
  });

  test("parcours d'un client : portefeuille, ordre, risque, stratégies", async ({ page }) => {
    test.setTimeout(240_000);
    await mkdir(FOLDER, { recursive: true });
    await signInAsNewClient(page, "rapport");
    await page.goto("/portfolios");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Démonstration");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Démonstration" })).toBeVisible();
    const portfolioPath = new URL(page.url()).pathname;

    await open(page, "/trade?symbol=KO");
    await page.getByLabel("Quantité", { exact: true }).fill("40");
    await expect(page.getByText(/Feu (vert|orange|rouge)/).first()).toBeVisible();
    // Tout le ticket, avec le coût estimé et le feu de risque connus avant l'envoi
    await page.waitForLoadState("networkidle");
    await page
      .getByRole("region", { name: "Quel ordre voulez-vous passer ?" })
      .screenshot({ path: `${FOLDER}07-trader-ticket.jpg`, type: "jpeg", quality: 78 });
    for (const purchase of PURCHASES) {
      await page.goto(`/trade?symbol=${purchase.symbol}`);
      await page.getByLabel("Quantité", { exact: true }).fill(purchase.quantity);
      await page
        .getByRole("button", { name: `Acheter ${purchase.quantity} ${purchase.symbol}` })
        .click();
      // Juste après un démarrage, le premier appel au modèle d'exécution peut prendre du temps
      await expect(
        page
          .getByRole("status")
          .filter({ hasText: /Ordre exécuté|Ordre en attente/ })
          .last(),
      ).toBeVisible({ timeout: ORDER_TIMEOUT_MS });
    }

    await open(page, "/dashboard");
    await shoot(page, "05-tableau-de-bord");
    await shoot(page, "05-tableau-de-bord-clair", "light");
    await open(page, "/markets");
    await shoot(page, "06-marches");
    await open(page, "/markets/KO");
    await shoot(page, "06-fiche-actif");
    await page.goto(portfolioPath);
    await expect(page.getByRole("table", { name: "Positions ouvertes" })).toBeVisible();
    await shoot(page, "08-portefeuille");
    await open(page, "/transactions");
    await shoot(page, "09-historique");

    await open(page, "/strategies");
    await expect(page.getByLabel("Début")).not.toHaveValue("");
    await page.getByRole("button", { name: "Lancer le backtest" }).click();
    await expect(page).toHaveURL(/\?backtest=/, { timeout: BACKTEST_TIMEOUT_MS });
    await expect(page.getByRole("table", { name: "Mesures de chaque stratégie" })).toBeVisible();
    // Le résultat : les courbes des quatre stratégies et leur « À retenir »
    await page.getByRole("region", { name: "Valeur de chaque stratégie" }).evaluate((region) => {
      region.scrollIntoView({ block: "start" });
    });
    await shoot(page, "10-strategies");
    await open(page, "/my-analyses");
    await shoot(page, "11-mes-analyses");
  });

  test("écrans d'administration @admin", async ({ page }) => {
    test.setTimeout(120_000);
    await mkdir(FOLDER, { recursive: true });
    await signIn(page, "admin@floorlight.test");
    await open(page, "/admin/users");
    await shoot(page, "12-admin-utilisateurs");
    await open(page, "/admin/audit-log");
    await shoot(page, "13-admin-journal");
    await open(page, "/admin/market-data");
    await shoot(page, "14-admin-donnees");
    await open(page, "/admin/simulation-settings");
    await shoot(page, "15-admin-parametres");
    await open(page, "/admin/supervision");
    await shoot(page, "16-admin-supervision");
  });
});
