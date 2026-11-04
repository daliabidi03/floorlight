import { expect, test } from "@playwright/test";

import { mockHome } from "./interface-home";
import { isAgainstRunningStack } from "./session";

/**
 * Sans carte graphique, le processeur fait tout le dessin : le globe et le flou occupaient 254 % de
 * processeur sur le tableau de bord (ADR-030), au point de fausser le budget de latence de la CI.
 * La page passe alors en rendu léger : carte 2D, verre plein, aucune animation continue.
 */
test.use({ launchOptions: { args: ["--disable-gpu"] } });

test.describe("rendu léger sans carte graphique", () => {
  test.skip(isAgainstRunningStack, "Page publique simulée, le navigateur suffit.");

  test("l'accueil se passe du globe, du flou et des animations continues", async ({ page }) => {
    await mockHome(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    await expect(page.locator("html")).toHaveAttribute("data-rendering", "light");
    await expect(page.locator("canvas")).toHaveCount(0);
    const pane = page.locator(".glass-pane").first();
    await expect(pane).toHaveCSS("backdrop-filter", "none");
    const endless = await page.evaluate(
      () =>
        document.getAnimations().filter((animation) => {
          const timing = animation.effect?.getComputedTiming();
          return timing?.iterations === Number.POSITIVE_INFINITY;
        }).length,
    );
    expect(endless).toBe(0);
  });
});
