import { execFileSync } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { isAgainstRunningStack, signInAsNewClient } from "./session";

/**
 * Captures d'une direction artistique (choix de la direction, 04/11/2026) : le haut de l'accueil
 * et le tableau de bord d'un client avec un vrai portefeuille, à 1 440 et 390 px, en sombre et en
 * clair, et un GIF de 10 secondes. À la demande, sur le serveur de développement branché au gateway :
 * `E2E_BASE_URL=http://localhost:5174 DIRECTION=nuit npx playwright test e2e/direction-captures.spec.ts`
 * Le navigateur utilise la vraie carte graphique : sans elle, la planète passe en 2D.
 */
const DIRECTION = process.env.DIRECTION;
const REPOSITORY = fileURLToPath(new URL("../../../", import.meta.url));
const FOLDER = fileURLToPath(
  new URL(`../../../docs/captures/design/directions/${DIRECTION ?? "aucune"}/`, import.meta.url),
);
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
const THEMES = ["sombre", "clair"] as const;
type Theme = (typeof THEMES)[number];
const SETTLE_MS = 5_000;
const READY_TIMEOUT_MS = 45_000;
const GIF_PART_MS = 5_000;
const CAPTURE_TIMEOUT_MS = 6 * 60_000;
const PURCHASES = [
  { symbol: "KO", quantity: "40" },
  { symbol: "UST-2031", quantity: "50" },
  { symbol: "GC", quantity: "2" },
  { symbol: "EURUSD", quantity: "5000" },
];

async function setTheme(page: Page, theme: Theme): Promise<void> {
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

async function capture(page: Page, name: string, path: string, ready?: RegExp): Promise<void> {
  for (const theme of THEMES) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await setTheme(page, theme);
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await page.goto(path);
      if (ready !== undefined) {
        await expect(page.getByText(ready).first()).toBeVisible({ timeout: READY_TIMEOUT_MS });
      }
      await page.waitForTimeout(SETTLE_MS);
      await page.screenshot({
        path: `${FOLDER}${name}-${theme}-${String(viewport.width)}.png`,
      });
    }
  }
}

async function recordPart(page: Page, folder: string, start: number): Promise<number> {
  const end = Date.now() + GIF_PART_MS;
  let index = start;
  while (Date.now() < end) {
    await page.screenshot({
      path: `${folder}${String(index).padStart(3, "0")}.png`,
      type: "png",
    });
    index += 1;
  }
  return index;
}

// La vraie carte graphique : sans elle, la planète passe en 2D (au niveau du fichier, Playwright
// ne relance pas de navigateur pour un groupe de tests)
test.use({
  launchOptions: { args: ["--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] },
});

test.describe("captures d'une direction artistique", () => {
  test.skip(
    !isAgainstRunningStack || DIRECTION === undefined,
    "À la demande : DIRECTION=<nom> avec E2E_BASE_URL.",
  );
  test("accueil et tableau de bord, puis le GIF", async ({ page }) => {
    test.setTimeout(CAPTURE_TIMEOUT_MS);
    await mkdir(FOLDER, { recursive: true });
    await capture(page, "accueil", "/");

    // Le GIF commence chez un visiteur, sur l'accueil, en sombre
    const frames = `${FOLDER}images/`;
    await mkdir(frames, { recursive: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await setTheme(page, "sombre");
    await page.reload();
    const homeFrames = await recordPart(page, frames, 0);

    await signInAsNewClient(page, "direction");
    await page.goto("/portfolios");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Démonstration");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Démonstration" })).toBeVisible();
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
    await capture(page, "tableau-de-bord", "/dashboard", /depuis (l'ouverture|la clôture)/);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/dashboard");
    await setTheme(page, "sombre");
    await page.goto("/dashboard");
    const total = await recordPart(page, frames, homeFrames);

    execFileSync(
      "uv",
      [
        "run",
        "--project",
        "services/market-engine",
        "python",
        "docs/captures/design/gif_from_frames.py",
        frames,
        `${FOLDER}apercu.gif`,
        String(Math.round((GIF_PART_MS * 2) / total)),
      ],
      { cwd: REPOSITORY, stdio: "inherit" },
    );
    await rm(frames, { recursive: true });
  });
});
