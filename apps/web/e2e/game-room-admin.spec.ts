import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import {
  collectConsoleProblems,
  isAgainstRunningStack,
  signIn,
  signInAsNewClient,
} from "./session";

const THIRD_LEVEL = "Niveau 3 : L'étude de marché";

async function levelRow(page: Page, name: string) {
  await page.goto("/game-room");
  return page.getByRole("heading", { name }).locator("xpath=ancestor::li[1]");
}

/**
 * La Salle des jeux administrée sur la plateforme réelle (EXT-47 à EXT-49) : l'administrateur
 * suit un joueur, lui ouvre un niveau, règle un niveau, et teste tout hors classement.
 */
test.describe("Salle des jeux administrée (plateforme réelle)", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("l'administrateur ouvre un niveau pour un joueur, puis le lui referme", async ({
    browser,
  }) => {
    const playerContext = await browser.newContext();
    const player = await playerContext.newPage();
    const prefix = `suivi${String(Date.now() % 1_000_000)}`;
    await signInAsNewClient(player, prefix);
    await expect(await levelRow(player, THIRD_LEVEL)).toContainText("Verrouillé");

    const adminContext = await browser.newContext();
    const admin = await adminContext.newPage();
    const adminProblems = collectConsoleProblems(admin);
    await signIn(admin, "admin@floorlight.test");
    await admin.goto("/admin/players");
    await expect(admin.getByRole("heading", { level: 1, name: "Suivi des joueurs" })).toBeVisible();
    await admin.getByLabel("Chercher un joueur").fill(prefix);
    const table = admin.getByRole("table", { name: "Joueurs" });
    await expect(table.getByRole("row", { name: new RegExp(`Parcours ${prefix}`) })).toBeVisible();
    expect((await analyzeAccessibility(admin)).violations).toEqual([]);

    await admin.getByRole("button", { name: `Gérer Parcours ${prefix}` }).click();
    const panel = admin.getByRole("dialog", { name: `Parcours ${prefix}` });
    const opened = admin.waitForResponse(
      (response) => response.url().endsWith("/levels/etude-de-marche/access") && response.ok(),
    );
    await panel.getByLabel("Accès au niveau 3 pour ce joueur").selectOption("open");
    await opened;
    await expect(
      (await levelRow(player, THIRD_LEVEL)).getByRole("button", { name: /Jouer/ }),
    ).toBeVisible();

    const closed = admin.waitForResponse(
      (response) => response.url().endsWith("/levels/etude-de-marche/access") && response.ok(),
    );
    await panel.getByLabel("Accès au niveau 3 pour ce joueur").selectOption("order");
    await closed;
    await expect(await levelRow(player, THIRD_LEVEL)).toContainText("Verrouillé");

    expect(adminProblems).toEqual([]);
    await playerContext.close();
    await adminContext.close();
  });

  test("l'administrateur règle un niveau, puis teste la salle hors classement", async ({
    page,
  }) => {
    const problems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");
    await page.goto("/admin/players");
    await page.getByRole("tab", { name: "Niveaux" }).click();
    const levels = page.getByRole("table", { name: "Niveaux de la Salle des jeux" });
    await expect(levels.getByRole("row")).toHaveCount(21);

    const setLoss = async (percent: string) => {
      await levels.getByRole("button", { name: "Régler le niveau 1", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: /Régler le niveau 1/ });
      await dialog.getByLabel("Perte autorisée depuis le plus haut (%)").fill(percent);
      const saved = page.waitForResponse(
        (response) =>
          response.url().endsWith("/admin/game-room/levels/marche-tranquille") &&
          response.request().method() === "PUT",
      );
      await dialog.getByRole("button", { name: "Enregistrer" }).click();
      expect((await saved).status()).toBe(200);
      await expect(dialog).toBeHidden();
    };
    await setLoss("20");
    await expect(levels.getByRole("row", { name: /Le marché tranquille/ })).toContainText("20 %");
    // Le niveau retrouve son réglage d'origine : les autres parcours le supposent
    await setLoss("15");
    await expect(levels.getByRole("row", { name: /Le marché tranquille/ })).toContainText("15 %");

    await page.goto("/game-room");
    await expect(page.getByText("Mode test de l'administration")).toBeVisible();
    await page.getByRole("button", { name: "Voir les niveaux du chapitre 5" }).click();
    await expect(page.getByRole("button", { name: /Jouer le niveau 20/ })).toBeVisible();
    expect(problems).toEqual([]);
  });
});
