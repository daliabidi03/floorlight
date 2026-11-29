import { expect, type Page, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/**
 * Le Financial Command Center sur la plateforme réelle (EXT-243, B.9), rôle par rôle : chaque rôle
 * voit le Pouls des marchés et le Radar en tête ; l'apprenant aussi sa position, sa prochaine étape
 * et l'espace d'intelligence. À 1 366 × 768, le Pouls commence avant 200 px ; à 1 440 × 900, les
 * cinq zones de l'apprenant tiennent dans un seul écran. Aucune erreur dans la console.
 */
const FIRST_OBJECT_MAX_TOP = 200;

const ROLES = [
  { name: "apprenant", email: "trader@floorlight.test", isLearner: true },
  { name: "analyste", email: "analyste@floorlight.test", isLearner: false },
  { name: "formateur", email: "instructeur@floorlight.test", isLearner: false },
  { name: "administrateur", email: "admin@floorlight.test", isLearner: false },
];

const LEARNER_ZONES = [
  "Pouls des marchés",
  "Votre position",
  "Radar",
  "Votre prochaine étape",
  "Espace d'intelligence",
];

async function openCommandCenter(page: Page, email: string): Promise<void> {
  await signIn(page, email);
  await page.goto("/dashboard");
  await expect(page.getByRole("region", { name: "Pouls des marchés" })).toBeVisible();
}

test.describe("Financial Command Center (plateforme réelle)", () => {
  test.skip(
    !isAgainstRunningStack,
    "Les cinq zones lisent les quatre services : plateforme réelle seulement.",
  );

  for (const role of ROLES) {
    test(`le compte ${role.name} : le Pouls et le Radar en tête`, async ({ page }) => {
      const problems = collectConsoleProblems(page);
      await openCommandCenter(page, role.email);

      await expect(page.getByRole("region", { name: "Radar" })).toBeVisible();
      if (role.isLearner) {
        for (const zone of LEARNER_ZONES) {
          await expect(page.getByRole("region", { name: zone })).toBeVisible();
        }
        // Le chiffre dominant : la valeur du portefeuille, dans sa devise
        await expect(
          page.getByRole("region", { name: "Votre position" }).getByText("Valeur du portefeuille"),
        ).toBeVisible();
      } else {
        await expect(page.getByRole("region", { name: "Votre position" })).toHaveCount(0);
      }
      expect(problems).toEqual([]);
    });
  }

  test("à 1 366 × 768, le Pouls des marchés commence avant 200 px", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await openCommandCenter(page, "trader@floorlight.test");

    const pulse = await page.getByRole("region", { name: "Pouls des marchés" }).boundingBox();

    expect(pulse?.y ?? Number.POSITIVE_INFINITY).toBeLessThan(FIRST_OBJECT_MAX_TOP);
  });

  test("à 1 440 × 900, les cinq zones de l'apprenant tiennent dans un seul écran", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openCommandCenter(page, "trader@floorlight.test");
    await expect(page.getByRole("region", { name: "Espace d'intelligence" })).toBeVisible();

    for (const zone of LEARNER_ZONES) {
      const box = await page.getByRole("region", { name: zone }).boundingBox();
      expect(box, zone).not.toBeNull();
      expect((box?.y ?? 0) + (box?.height ?? 0), zone).toBeLessThanOrEqual(900);
    }
  });
});
