import { expect, test } from "@playwright/test";

import { mockHome } from "./interface-home";
import { isAgainstRunningStack } from "./session";

/**
 * Les pages publiques ne bougent pas d'un pixel quand l'application change de design (EXT-198,
 * ADR-096 D1). Références prises le 20/11/2026 sur `main` 71b54280, avant le design « Terminal
 * institutionnel » : l'accueil (premier écran) et la connexion, à 1 440 et 390 px. Interface seule :
 * API simulée, horloge figée, animations coupées, pour que seule la mise en forme compte.
 */
const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
const FIXED_TIME = new Date("2026-11-20T09:30:00Z");
// Tolérance quasi nulle : quelques pixels d'anticrénelage au plus, jamais une couleur ou un décalage
const MAX_DIFF_PIXELS = 20;

test.describe("pages publiques identiques au pixel près (EXT-198)", () => {
  test.skip(isAgainstRunningStack, "comparaison faite en interface seule, sur des données fixes");

  for (const { width, height } of SIZES) {
    test(`accueil et connexion à ${String(width)} px`, async ({ page }) => {
      await page.clock.setFixedTime(FIXED_TIME);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height });
      await mockHome(page);
      await page.route("**/api/v1/auth/oidc/providers", (route) =>
        route.fulfill({
          json: ["google", "microsoft", "facebook", "x"].map((code) => ({
            code,
            label: code === "x" ? "X" : code.charAt(0).toUpperCase() + code.slice(1),
            isEnabled: false,
          })),
        }),
      );

      // « soft » : les deux écrans sont comparés, et montrés par le rapport, même si le premier diffère
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      await expect.soft(page).toHaveScreenshot(`accueil-${String(width)}.png`, {
        animations: "disabled",
        maxDiffPixels: MAX_DIFF_PIXELS,
      });

      await page.goto("/login");
      await expect(page.getByRole("heading", { level: 1, name: "Se connecter" })).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expect.soft(page).toHaveScreenshot(`connexion-${String(width)}.png`, {
        animations: "disabled",
        maxDiffPixels: MAX_DIFF_PIXELS,
      });
    });
  }
});
