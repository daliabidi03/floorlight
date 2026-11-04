import { expect, test } from "@playwright/test";

import { ADMIN_ACCOUNT, signIn } from "./session";

/**
 * Preuve d'une restauration, vue de l'application (ADR-031) : `task db:restore:test` a déjà comparé
 * les comptes et la chaîne d'audit ligne à ligne. Ici, un vrai mot de passe ouvre une vraie session
 * et core-api recalcule lui-même toute la chaîne. Ce fichier ne tourne que dans cette tâche.
 */
test.describe("après une restauration", () => {
  test.skip(process.env.E2E_RESTORE_PROOF !== "1", "À la demande : task db:restore:test.");

  test(
    "un client retrouve son compte, son mot de passe et ses portefeuilles",
    ADMIN_ACCOUNT,
    async ({ page }) => {
      await signIn(page, "trader@floorlight.test");
      await page.goto("/portfolios");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    },
  );

  test(
    "l'administrateur retrouve les comptes et un journal d'audit intact",
    ADMIN_ACCOUNT,
    async ({ page }) => {
      await signIn(page, "admin@floorlight.test");
      await page.goto("/admin/users");
      await page.getByLabel("Rechercher un compte").fill("trader@floorlight.test");
      const accounts = page.getByRole("table", { name: "Comptes utilisateurs" });
      await expect(accounts.getByText("Trader (démo)")).toBeVisible();

      await page.goto("/admin/audit-log");
      await page.getByRole("button", { name: "Vérifier l'intégrité" }).click();
      await expect(page.getByText("Journal intact")).toBeVisible();
    },
  );
});
