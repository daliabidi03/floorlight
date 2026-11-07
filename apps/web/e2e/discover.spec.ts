import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { mockHome } from "./interface-home";
import { THEME_VARIANTS, usePreferences } from "./preferences";
import { collectConsoleProblems, isAgainstRunningStack } from "./session";

/**
 * « Découvrir » (EXT-21) : ce qu'est Floorlight, pour tout le monde. Vraies données avec
 * E2E_BASE_URL. Le contenu demandé, le clavier, le « ? » des chiffres, le petit mobile, WCAG.
 */
const SECTIONS = [
  "Quatre façons d'entrer en salle",
  "Ce que l'on fait dans la salle",
  "Trois étapes pour commencer",
  "D'où viennent les chiffres",
  "Votre compte est protégé",
  "Questions fréquentes",
  "Votre premier ordre vous attend",
];
const SMALL_PHONE = { width: 390, height: 780 };

test.describe("page Découvrir, pour tout le monde", () => {
  test.beforeEach(async ({ page }) => {
    if (!isAgainstRunningStack) {
      await mockHome(page);
    }
  });

  test("dit ce qu'est Floorlight et mène à l'inscription, chaque chiffre avec sa source", async ({
    page,
  }) => {
    const problems = collectConsoleProblems(page);
    await page.goto("/discover");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Une salle de marché où l'on apprend sans risque",
      }),
    ).toBeVisible();
    for (const name of SECTIONS) {
      await expect(page.getByRole("heading", { level: 2, name })).toBeAttached();
    }

    const question = page.getByRole("button", {
      name: /D'où vient ce chiffre : .* instruments suivis/,
    });
    await question.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(question).toBeFocused();

    const closing = page.getByRole("region", { name: "Votre premier ordre vous attend" });
    await expect(closing.getByRole("link", { name: "Commencer gratuitement" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(problems).toEqual([]);
  });

  test("au clavier : une question de la FAQ se déplie et se replie", async ({ page }) => {
    await page.goto("/discover");
    const question = page.getByRole("button", { name: "Puis-je perdre de l'argent ?" });

    await question.focus();
    await page.keyboard.press("Enter");
    await expect(question).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText("Tout se joue en argent virtuel")).toBeVisible();

    await page.keyboard.press("Enter");
    await expect(question).toHaveAttribute("aria-expanded", "false");
  });

  test("mène au récit de la salle de marché", async ({ page }) => {
    await page.goto("/discover");

    await page.getByRole("link", { name: "Voir comment fonctionne une salle de marché" }).click();

    await expect(
      page.getByRole("heading", { level: 1, name: "Comment fonctionne une salle de marché" }),
    ).toBeVisible();
  });

  test("sur un petit mobile, la page tient dans la largeur de l'écran", async ({ page }) => {
    await page.setViewportSize(SMALL_PHONE);
    await page.goto("/discover");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  for (const variant of THEME_VARIANTS) {
    test(`WCAG 2.2 AA sur toute la page — thème ${variant.name}`, async ({ page }) => {
      await usePreferences(page, variant);
      await page.goto("/discover");
      await expect(page.getByRole("heading", { name: "Questions fréquentes" })).toBeAttached();

      expect((await analyzeAccessibility(page)).violations).toEqual([]);
    });
  }
});
