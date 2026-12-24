import { expect, type Page, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/**
 * Le Financial Command Center sur la plateforme réelle (EXT-243, B.9), rôle par rôle : chaque rôle
 * voit le Pouls des marchés, avec le Radar ; l'apprenant voit trois blocs, sa position en premier
 * (audit du 23/12/2026). À 1 366 × 768, sa position commence avant 200 px ; à 1 440 × 900, les trois
 * blocs tiennent dans un seul écran. Aucune erreur dans la console.
 */
const FIRST_OBJECT_MAX_TOP = 200;

const ROLES = [
  { name: "apprenant", email: "trader@floorlight.test", isLearner: true },
  { name: "analyste", email: "analyste@floorlight.test", isLearner: false },
  { name: "formateur", email: "instructeur@floorlight.test", isLearner: false },
  { name: "administrateur", email: "admin@floorlight.test", isLearner: false },
];

const LEARNER_ZONES = ["Votre position", "Votre prochaine étape", "Les marchés aujourd'hui"];

async function openCommandCenter(page: Page, email: string): Promise<void> {
  await signIn(page, email);
  await page.goto("/dashboard");
  await expect(page.getByRole("region", { name: "Les marchés aujourd'hui" })).toBeVisible();
}

test.describe("Financial Command Center (plateforme réelle)", () => {
  test.skip(
    !isAgainstRunningStack,
    "Les zones lisent les quatre services : plateforme réelle seulement.",
  );

  for (const role of ROLES) {
    test(`le compte ${role.name} : ses blocs en tête`, async ({ page }) => {
      const problems = collectConsoleProblems(page);
      await openCommandCenter(page, role.email);

      if (role.isLearner) {
        for (const zone of LEARNER_ZONES) {
          await expect(page.getByRole("region", { name: zone })).toBeVisible();
        }
        // Le chiffre dominant : la valeur du portefeuille, dans sa devise
        await expect(
          page.getByRole("region", { name: "Votre position" }).getByText("Valeur du portefeuille"),
        ).toBeVisible();
      } else {
        await expect(page.getByRole("region", { name: "Radar" })).toBeVisible();
        await expect(page.getByRole("region", { name: "Votre position" })).toHaveCount(0);
      }
      expect(problems).toEqual([]);
    });
  }

  test("à 1 366 × 768, la position de l'apprenant commence avant 200 px", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await openCommandCenter(page, "trader@floorlight.test");

    const position = await page.getByRole("region", { name: "Votre position" }).boundingBox();

    expect(position?.y ?? Number.POSITIVE_INFINITY).toBeLessThan(FIRST_OBJECT_MAX_TOP);
  });

  test("à 1 440 × 900, les trois blocs de l'apprenant tiennent dans un seul écran", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openCommandCenter(page, "trader@floorlight.test");

    for (const zone of LEARNER_ZONES) {
      const box = await page.getByRole("region", { name: zone }).boundingBox();
      expect(box, zone).not.toBeNull();
      expect((box?.y ?? 0) + (box?.height ?? 0), zone).toBeLessThanOrEqual(900);
    }
  });
});
