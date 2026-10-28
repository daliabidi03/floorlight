import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { THEME_VARIANTS, usePreferences } from "./preferences";
import { isAgainstRunningStack, mockGlossary } from "./session";

// Règles WCAG 2.2 niveaux A et AA (NFR-02)
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const variant of THEME_VARIANTS) {
  test.describe(`page /design — thème ${variant.name}`, () => {
    test.beforeEach(async ({ page }) => {
      await usePreferences(page, variant);
      if (!isAgainstRunningStack) {
        await mockGlossary(page);
      }
    });

    test("s'affiche dans le bon thème, sans erreur dans la console", async ({ page }, testInfo) => {
      const consoleErrors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") {
          consoleErrors.push(message.text());
        }
      });

      await page.goto("/design");

      await expect(
        page.getByRole("heading", { level: 1, name: "Design system de Floorlight" }),
      ).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("data-theme", variant.theme);
      await page.screenshot({
        path: testInfo.outputPath(`design-${variant.name}.png`),
        fullPage: true,
      });
      expect(consoleErrors).toEqual([]);
    });

    test("respecte WCAG 2.2 AA selon axe-core", async ({ page }) => {
      await page.goto("/design");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

      expect(
        results.violations.map(({ id, help, nodes }) => ({ id, help, nodes: nodes.length })),
      ).toEqual([]);
    });
  });
}

test("les couleurs affichées sur /design suivent le système, puis le thème choisi", async ({
  page,
}) => {
  if (!isAgainstRunningStack) {
    await mockGlossary(page);
  }
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/design");
  const background = page.getByText("--bg", { exact: true }).locator("..");

  await expect(background).toContainText("#0a0e14");
  // Bouton de la barre du haut (la page en montre un second, dans sa présentation)
  await page.getByRole("button", { name: "Passer au thème clair" }).first().click();
  await expect(background).toContainText("#f7f5f0");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});
