import { expect, test } from "@playwright/test";

import {
  ADMIN_ACCOUNT,
  collectConsoleProblems,
  isAgainstRunningStack,
  openAdminSession,
} from "./session";

const REASON = "Vérification du parcours complet";

/**
 * Données IA sur la plateforme réelle (ADM-04) : chaque jeu est mesuré à l'ouverture, et le
 * sentiment s'écarte avec une raison, puis se reprend, pour laisser la base telle quelle.
 */
test.describe("données des modèles d'IA sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test(
    "écarter le sentiment avec une raison, puis le reprendre",
    ADMIN_ACCOUNT,
    async ({ page }) => {
      const consoleProblems = collectConsoleProblems(page);
      await openAdminSession(page);
      await page.goto("/admin/ai-data");

      // Le détail de chaque jeu est dans un volet replié (EXT-245)
      await page.getByText("Détail par jeu", { exact: true }).click();
      const history = page.getByRole("region", { name: "Historique quotidien des marchés" });
      await expect(history).toContainText("séances, du");
      await history.getByRole("button", { name: "Préparation et sources" }).click();
      await expect(history).toContainText("Agent de trading");
      await expect(history.getByRole("button", { name: /^Écarter/ })).toHaveCount(0);
      await expect(
        page.getByRole("region", { name: "Financial PhraseBank en français" }),
      ).toContainText("4 836 phrases");

      const news = page.getByRole("region", { name: "Sentiment des actualités" });
      await news.getByRole("button", { name: /^Écarter/ }).click();
      await page.getByLabel("Raison de cette décision").fill(REASON);
      await page.getByRole("dialog").getByRole("button", { name: "Écarter" }).click();
      await expect(news).toContainText("Écarté des prochains entraînements");
      await expect(news).toContainText(REASON);

      await news.getByRole("button", { name: /^Reprendre/ }).click();
      await page.getByLabel("Raison de cette décision").fill(REASON);
      await page.getByRole("dialog").getByRole("button", { name: "Reprendre" }).click();
      await expect(news.getByRole("button", { name: /^Écarter/ })).toBeVisible();
      await expect(news).not.toContainText("Écarté des prochains entraînements");
      expect(consoleProblems).toEqual([]);
    },
  );

  test("les données des modèles ne sont pas publiques", async ({ request }) => {
    expect((await request.get("/api/v1/ai/datasets")).status()).toBe(401);
  });
});
