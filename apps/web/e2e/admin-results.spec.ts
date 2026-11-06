import { expect, test } from "@playwright/test";

import {
  ADMIN_ACCOUNT,
  collectConsoleProblems,
  isAgainstRunningStack,
  openAdminSession,
} from "./session";

/**
 * Résultats des simulations sur la plateforme réelle (ADM-08) : les trois modules réunis, avec
 * le pseudonyme de leur auteur, qui vient de core-api.
 */
test.describe("résultats des simulations sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("chercher un résultat parmi tous les modules", ADMIN_ACCOUNT, async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await openAdminSession(page);
    await page.goto("/admin/results");

    const table = page.getByRole("table", { name: "Résultats de la plateforme" });
    await expect(table.getByRole("row").nth(1)).toBeVisible({ timeout: 15_000 });
    await expect(table).not.toContainText("Compte supprimé ou inconnu");

    await page.getByLabel("Chercher un résultat").fill("aucun résultat ne porte ce nom");
    await expect(page.getByText("Aucun résultat")).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });
});
