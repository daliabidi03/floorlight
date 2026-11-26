import { expect, test } from "@playwright/test";

import { INTERFACE_MARKETS, isAgainstRunningStack, openAdminSession } from "./session";

/** Assez de places pour que la liste dépasse l'écran, comme les 60 et quelques places réelles. */
const MANY_PLACES = 60;

/**
 * Panneaux, menus et fenêtres (EXT-100) : ce qui y défile garde son défilement ; la page derrière
 * reste immobile pendant l'ouverture ; Échap et un clic à l'extérieur ferment.
 */
test.describe("le défilement reste dans le panneau", () => {
  test("menu des places : la liste défile seule, la page ne bouge pas, Échap et clic extérieur ferment", async ({
    page,
  }) => {
    await openAdminSession(page);
    if (!isAgainstRunningStack) {
      const [model] = INTERFACE_MARKETS;
      await page.route("**/api/v1/market/markets", (route) =>
        route.fulfill({
          json: Array.from({ length: MANY_PLACES }, (_, index) => ({
            ...model,
            code: `P${String(index)}`,
            name: `Place n° ${String(index + 1)}`,
          })),
        }),
      );
    }
    // Un écran bas : la page a toujours de quoi défiler derrière le menu
    await page.setViewportSize({ width: 1280, height: 480 });
    await page.goto("/profile");
    await page.waitForLoadState("networkidle");
    const trigger = page.getByRole("button", { name: /marchés ouverts|marchés :/ });
    await expect(trigger).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight),
      "la page défile",
    ).toBe(true);
    const pageBefore = await page.evaluate(() => window.scrollY);

    await trigger.click();
    const panel = page.getByRole("dialog");
    await expect(panel.getByText("Marchés et leur séance")).toBeVisible();
    expect(await page.evaluate(() => window.scrollY), "l'ouverture ne déplace pas la page").toBe(
      pageBefore,
    );
    const box = await panel.boundingBox();
    expect(box?.height ?? 0, "le panneau tient dans l'écran").toBeLessThanOrEqual(480);
    if (box !== null) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    }
    for (let step = 0; step < 12; step += 1) {
      await page.mouse.wheel(0, 600);
    }
    await expect.poll(() => panel.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.scrollY), "la page n'a pas bougé").toBe(pageBefore);
    await expect(panel).toHaveCSS("overscroll-behavior-y", "contain");

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await trigger.click();
    await expect(panel).toBeVisible();
    await page.mouse.click(5, 460);
    await expect(panel).toBeHidden();
  });
});
