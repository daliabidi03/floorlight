import { expect, type Locator, test } from "@playwright/test";

import { isAgainstRunningStack, signInAsNewClient } from "./session";

/**
 * Pose une question à Dali et attend sa réponse vérifiée (le dernier échange de la conversation).
 * La réponse arrive au fur et à mesure (EXT-117) : on attend l'échange terminé, pas l'ouverture
 * du flux.
 */
async function ask(panel: Locator, question: string): Promise<Locator> {
  const exchanges = panel.locator("[data-dali-exchange]");
  const before = await exchanges.count();
  await panel.getByLabel("Votre question à Dali").fill(question);
  await panel.getByRole("button", { name: "Demander" }).click();
  await expect(exchanges).toHaveCount(before + 1, { timeout: 30_000 });
  return exchanges.last();
}

/**
 * Dali sur la vraie plateforme (EXT-103) : une question en derja, « cette page », une suite de la
 * conversation, et le refus de conseiller. La qualité mesurée sur 146 questions est vérifiée par
 * DaliEvaluationIntegrationTest ; ce parcours prouve que l'écran la rend.
 */
/** Largeur du bouton de Dali réduit à son étincelle (40 px) : au-delà, il porte un libellé. */
const DALI_ICON_ONLY_WIDTH = 48;

test.describe("Dali comprend la question, la page et la conversation", () => {
  test.skip(!isAgainstRunningStack, "Plateforme démarrée seulement : task test:e2e:stack.");

  test("derja, page ouverte, suite, conseil refusé", async ({ page }) => {
    await signInAsNewClient(page, "dali");
    await page.goto("/markets");
    // À 1 440 px, le bouton se lit « Dali », pas une étincelle seule (AUD-17)
    const daliButton = page.getByRole("button", { name: "Demander à Dali" });
    await expect(daliButton).toBeVisible();
    expect((await daliButton.boundingBox())?.width ?? 0).toBeGreaterThan(DALI_ICON_ONLY_WIDTH);
    await daliButton.click();
    const panel = page.getByRole("dialog", { name: "Dali, l'assistant du site" });

    const derja = await ask(panel, "chnowa el spread");
    await expect(derja.locator("p[lang='aeb-Latn']")).toBeVisible();
    await expect(derja.getByText(/Lire le passage : Fourchette/)).toBeVisible();

    const aboutPage = await ask(panel, "à quoi sert cette page ?");
    await expect(aboutPage.getByText(/Source : La page Les marchés/)).toBeVisible();

    const followUp = await ask(panel, "C'est quoi une option d'achat ?");
    await expect(followUp.getByText(/Lire le passage : Option d'achat/)).toBeVisible();
    const put = await ask(panel, "et le put ?");
    await expect(put.getByText(/Lire le passage : Option de vente/)).toBeVisible();

    const advice = await ask(panel, "nechri wala le KO");
    await expect(advice.getByText(/nasi7a/)).toBeVisible();
  });
});

/**
 * L'historique sur la vraie plateforme (EXT-116) : la question posée est gardée, la conversation
 * se renomme puis se supprime. Une seule question : le quota du modèle sert aux vraies
 * conversations (ADR-078 D7).
 */
test.describe("Dali garde mes conversations", () => {
  test.skip(!isAgainstRunningStack, "Plateforme démarrée seulement : task test:e2e:stack.");

  test("la question posée est rangée, renommée, puis supprimée", async ({ page }) => {
    await signInAsNewClient(page, "dali-historique");
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Demander à Dali" }).click();
    const panel = page.getByRole("dialog", { name: "Dali, l'assistant du site" });
    await ask(panel, "C'est quoi un stop-loss ?");

    await panel.getByRole("button", { name: "Mes conversations" }).click();
    const list = panel.getByRole("list", { name: "Mes conversations avec Dali" });
    await expect(list.getByRole("button", { name: /^C'est quoi un stop-loss \?/ })).toBeVisible();

    await list.getByRole("button", { name: "Renommer « C'est quoi un stop-loss ? »" }).click();
    await list.getByLabel("Nouveau titre").fill("Mon stop-loss");
    await list.getByRole("button", { name: "Enregistrer" }).click();
    await expect(list.getByRole("button", { name: /^Mon stop-loss/ })).toBeVisible();

    await list.getByRole("button", { name: "Supprimer « Mon stop-loss »" }).click();
    await list.getByRole("button", { name: "Supprimer", exact: true }).click();
    await expect(panel.getByText(/^Aucune conversation pour l'instant/)).toBeVisible();
  });
});

/** Les écrans du parcours : un portable courant, puis un téléphone avec sa barre de navigation. */
const FIRST_SCREENS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const;

test.describe("Dali plein écran se lit sans défiler", () => {
  test.skip(!isAgainstRunningStack, "Plateforme démarrée seulement : task test:e2e:stack.");

  test("la zone de saisie est dans le premier écran, jamais sous la barre du bas", async ({
    page,
  }) => {
    await signInAsNewClient(page, "dali-ecran");
    for (const size of FIRST_SCREENS) {
      await page.setViewportSize(size);
      await page.goto("/dali");
      const field = page.getByLabel("Votre question à Dali");
      await expect(field).toBeVisible();
      // Relecture n° 3 d'EXT-240 : le champ sortait du premier écran, ou la barre du bas le couvrait
      const isReachable = await field.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const topmost = document.elementFromPoint(
          box.left + box.width / 2,
          box.top + box.height / 2,
        );
        return (
          box.bottom <= window.innerHeight && (topmost === element || element.contains(topmost))
        );
      });
      expect(isReachable, `${String(size.width)} × ${String(size.height)}`).toBe(true);
    }
  });
});
