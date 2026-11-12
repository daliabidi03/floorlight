import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { isAgainstRunningStack, mockGlossary } from "./session";

// Règles WCAG 2.2 niveaux A et AA (NFR-02). La page /design est publique : elle s'affiche dans le
// registre clair de la partie publique, son seul thème (EXT-88).

test.describe("page /design", () => {
  test.beforeEach(async ({ page }) => {
    if (!isAgainstRunningStack) {
      await mockGlossary(page);
    }
  });

  test("s'affiche dans le registre public, sans erreur dans la console", async ({
    page,
  }, testInfo) => {
    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") {
        consoleErrors.push(message.text());
      }
    });

    await page.goto("/design");

    await expect(page.getByRole("heading", { level: 1, name: "Design system" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-space", "public");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    // Les couleurs affichées sont celles du registre : le plâtre de l'accueil
    await expect(page.getByText("--bg", { exact: true }).locator("..")).toContainText("#f7f7f4");
    await expect(page.getByRole("button", { name: /Passer au thème/ })).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath("design.png"), fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test("respecte WCAG 2.2 AA selon axe-core", async ({ page }) => {
    await page.goto("/design");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const results = await analyzeAccessibility(page);

    expect(
      results.violations.map(({ id, help, nodes }) => ({ id, help, nodes: nodes.length })),
    ).toEqual([]);
  });
});
