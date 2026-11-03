import { execFileSync } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { isAgainstRunningStack, signIn, signInAsNewClient } from "./session";

/**
 * Captures du design (feuille de route, étape 2) : les écrans clés, en sombre et en clair, avant et
 * après la refonte visuelle. Lancé à la demande sur la plateforme démarrée, places ouvertes :
 * `DESIGN_CAPTURES=avant task test:e2e:stack -- e2e/design-captures.spec.ts`.
 * Les fichiers vont dans `docs/captures/design/<avant|apres>/` (JPEG, 1 280 × 800).
 * Passe de design 3 : `DESIGN_WIDTHS=1440,768,390` prend chaque écran à ces largeurs (nom suffixé
 * par la largeur) et `DESIGN_FULL_PAGE=1` prend la page entière, pour la relecture de design.
 */
const SERIES = process.env.DESIGN_CAPTURES;
// fileURLToPath : le chemin du dépôt contient une espace (« faculte projet »), encodée dans l'URL
const FOLDER = fileURLToPath(
  new URL(`../../../docs/captures/design/${SERIES ?? "aucune"}/`, import.meta.url),
);
const THEMES = ["sombre", "clair"] as const;
const LEGACY_WIDTH = 1280;
const CAPTURE_HEIGHT = 900;
const WIDTHS = (process.env.DESIGN_WIDTHS ?? String(LEGACY_WIDTH)).split(",").map(Number);
const IS_FULL_PAGE = process.env.DESIGN_FULL_PAGE !== undefined;
// Chaque écran, à chaque largeur et dans chaque thème : quelques secondes par image
const CAPTURE_TIMEOUT_MS = 15 * 60_000;
// GIF animés (refonte 2, étape 2f) : images PNG assemblées par Pillow (gif_from_frames.py)
const REPOSITORY = fileURLToPath(new URL("../../../", import.meta.url));
const GIF_FRAME_MS = 700;
const HOME_SCROLL_STEPS = 18;
const HOME_SCROLL_PX = 450;
const DASHBOARD_FRAMES = 16;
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
  // Le thème se choisit à la plus grande largeur : sous 640 px, son bouton passe dans le menu du
  // compte (docs/02 §7) ; il est ensuite gardé avec les préférences pour les autres largeurs.
  const widest = Math.max(...WIDTHS);
  for (const theme of THEMES) {
    await page.setViewportSize({ width: widest, height: CAPTURE_HEIGHT });
    await page.goto(path);
    // Écran prêt d'abord : le profil relu (thème enregistré) ne doit pas défaire la bascule
    await ready();
    await page.waitForLoadState("networkidle");
    await setTheme(page, theme);
    for (const width of WIDTHS) {
      // Une seule largeur, celle d'origine : les noms de fichiers d'avant sont gardés
      const suffix = WIDTHS.length === 1 && width === LEGACY_WIDTH ? "" : `-${String(width)}`;
      await page.setViewportSize({ width, height: CAPTURE_HEIGHT });
      await page.goto(path);
      await ready();
      await page.waitForLoadState("networkidle");
      await expect(page.locator("html")).toHaveAttribute(
        "data-theme",
        theme === "sombre" ? "dark" : "light",
      );
      await page.screenshot({
        path: `${FOLDER}${name}-${theme}${suffix}.jpg`,
        type: "jpeg",
        quality: 80,
        animations: "disabled",
        fullPage: IS_FULL_PAGE,
      });
    }
  }
}

async function heading(page: Page) {
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
}

/** Prend une image après chaque pas, puis assemble le GIF dans le dossier des captures. */
async function recordGif(
  page: Page,
  name: string,
  frameCount: number,
  step: (index: number) => Promise<void>,
): Promise<void> {
  const frames = `${FOLDER}${name}-images/`;
  await mkdir(frames, { recursive: true });
  for (let index = 0; index < frameCount; index++) {
    await step(index);
    await page.screenshot({ path: `${frames}${String(index).padStart(3, "0")}.png` });
  }
  execFileSync(
    "uv",
    [
      "run",
      "--project",
      "services/market-engine",
      "python",
      "docs/captures/design/gif_from_frames.py",
      frames,
      `${FOLDER}${name}.gif`,
      String(GIF_FRAME_MS),
    ],
    { cwd: REPOSITORY, stdio: "inherit" },
  );
  // Seul le GIF est gardé : les images intermédiaires ne vont pas dans le dépôt
  await rm(frames, { recursive: true });
}

test.describe("captures du design", () => {
  test.skip(
    !isAgainstRunningStack || SERIES === undefined,
    "À la demande : DESIGN_CAPTURES=avant|apres sur la plateforme démarrée.",
  );
  test.use({ viewport: { width: 1280, height: 800 } });

  test("écrans publics", async ({ page }) => {
    test.setTimeout(CAPTURE_TIMEOUT_MS);
    await mkdir(FOLDER, { recursive: true });
    await capture(page, "accueil", "/", () => heading(page));
    await capture(page, "decouvrir", "/discover", () => heading(page));
    // Site public (ADR-029) : Sources et méthodologie, Apprendre, Marchés et une fiche sans compte
    await capture(page, "sources", "/sources", async () => {
      await heading(page);
      await expect(page.getByRole("heading", { level: 3 }).first()).toBeVisible();
    });
    await capture(page, "apprendre", "/learn", async () => {
      await heading(page);
      await expect(page.getByRole("article").first()).toBeVisible();
    });
    await capture(page, "marches-visiteur", "/markets", async () => {
      await heading(page);
      await expect(page.getByRole("table", { name: "Instruments du catalogue" })).toBeVisible();
    });
    await capture(page, "fiche-visiteur", "/markets/UST-2031", () => heading(page));
    await capture(page, "a-propos", "/about", () => heading(page));
    await capture(page, "connexion", "/login", () => heading(page));
    await capture(page, "design", "/design", () => heading(page));
  });

  test("écrans d'un client qui a un portefeuille", async ({ page }) => {
    test.setTimeout(CAPTURE_TIMEOUT_MS);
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
    await capture(page, "strategies", "/strategies", () => heading(page));
    await capture(page, "academie", "/academy", () => heading(page));
    await capture(page, "arene", "/arena", () => heading(page));
  });

  test("GIF de l'accueil et du tableau de bord", async ({ page }) => {
    test.skip(process.env.DESIGN_GIF === undefined, "À la demande : DESIGN_GIF=1.");
    test.setTimeout(180_000);
    await mkdir(FOLDER, { recursive: true });
    // L'accueil, parcouru de haut en bas comme un visiteur
    await page.goto("/");
    await heading(page);
    await page.waitForLoadState("networkidle");
    await setTheme(page, "sombre");
    await recordGif(page, "accueil", HOME_SCROLL_STEPS, async (index) => {
      if (index > 0) {
        await page.mouse.wheel(0, HOME_SCROLL_PX);
      }
      await page.waitForTimeout(GIF_FRAME_MS);
    });
    // Le tableau de bord d'un client : les prix bougent en direct
    await signIn(page, "trader@floorlight.test");
    await page.goto("/dashboard");
    await heading(page);
    await page.waitForLoadState("networkidle");
    await setTheme(page, "sombre");
    await recordGif(page, "tableau-de-bord", DASHBOARD_FRAMES, () =>
      page.waitForTimeout(GIF_FRAME_MS),
    );
  });

  test("écrans d'administration @admin", async ({ page }) => {
    test.setTimeout(CAPTURE_TIMEOUT_MS);
    await mkdir(FOLDER, { recursive: true });
    await signIn(page, "admin@floorlight.test");
    await capture(page, "admin-utilisateurs", "/admin/users", () => heading(page));
    await capture(page, "admin-donnees-marche", "/admin/market-data", () => heading(page));
    await capture(page, "admin-parametres", "/admin/simulation-settings", () => heading(page));
    await capture(page, "admin-supervision", "/admin/supervision", () => heading(page));
    await capture(page, "admin-audit", "/admin/audit-log", () => heading(page));
    await capture(page, "admin-statistiques", "/admin/statistics", () => heading(page));
    await capture(page, "admin-contenus", "/admin/learning-content", () => heading(page));
    await capture(page, "admin-scenarios", "/admin/market-scenarios", () => heading(page));
    await capture(page, "admin-modeles-ia", "/admin/ai-models", () => heading(page));
  });
});
