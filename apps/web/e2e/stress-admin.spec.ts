import { expect, test } from "@playwright/test";

import {
  ADMIN_ACCOUNT,
  collectConsoleProblems,
  isAgainstRunningStack,
  openAdminSession,
} from "./session";
import { openStressConfiguration } from "./story-runs";

const AUDIT_READ_MS = 3_000;
const AUDIT_DELIVERY_MS = 30_000;

/**
 * Administration du stress testing sur la plateforme réelle (ADM-05, ST-MDL-04) : publier un
 * scénario, le retrouver pour les analystes, l'archiver, régler un seuil puis le remettre. Chaque
 * action apparaît au journal d'audit, livré par risk-jobs à core-api.
 */
test.describe("administration du stress testing sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test(
    "publier, archiver, régler un seuil : chaque action est au journal",
    ADMIN_ACCOUNT,
    async ({ page }) => {
      const consoleProblems = collectConsoleProblems(page);
      await openAdminSession(page);
      await page.goto("/stress-testing/scenarios-and-thresholds");

      const name = `Partagé ${String(Date.now())}`;
      await page.getByRole("button", { name: "En partir : Récession" }).click();
      const editor = page.getByRole("dialog", { name: "Publier un scénario" });
      await editor.getByLabel("Nom du scénario").fill(name);
      await editor.getByRole("button", { name: "Enregistrer le scénario" }).click();
      await expect(editor).toBeHidden();
      await page.getByLabel("Chercher un scénario").fill(name);
      const scenarios = page.getByRole("table", { name: "Scénarios de stress" });
      await expect(scenarios).toContainText("Partagé");

      await page.goto("/stress-testing");
      await openStressConfiguration(page);
      // Le scénario partagé est dans le tiroir « Paramètres », onglet « Scénarios publiés » (EXT-215)
      await page.getByRole("button", { name: "Paramètres" }).click();
      await page.getByRole("tab", { name: "Scénarios publiés" }).click();
      await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
      await page.keyboard.press("Escape");

      await page.goto("/stress-testing/scenarios-and-thresholds");
      await page.getByLabel("Chercher un scénario").fill(name);
      await page.getByRole("button", { name: `Archiver ${name}` }).click();
      await expect(page.getByRole("button", { name: `Réactiver ${name}` })).toBeVisible();

      await page.getByRole("button", { name: "Régler Ratio de solvabilité" }).click();
      const threshold = page.getByRole("dialog");
      await threshold.getByLabel("Seuil orange (%)").fill("12,5");
      await threshold.getByRole("button", { name: "Enregistrer les seuils" }).click();
      await expect(threshold).toBeHidden();
      const thresholds = page.getByRole("table", { name: "Seuils des zones" });
      await expect(thresholds).toContainText(/12,5\s%/);

      await page.getByRole("button", { name: "Régler Ratio de solvabilité" }).click();
      await page.getByRole("dialog").getByLabel("Seuil orange (%)").fill("12");
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Enregistrer les seuils" })
        .click();
      await expect(page.getByRole("dialog")).toBeHidden();
      await expect(thresholds).toContainText(/12,0\s%/);

      // risk-jobs livre le journal à core-api toutes les quelques secondes
      await expect(async () => {
        await page.goto("/admin/audit-log");
        await expect(page.getByText("Seuil de stress modifié").first()).toBeVisible({
          timeout: AUDIT_READ_MS,
        });
      }).toPass({ timeout: AUDIT_DELIVERY_MS });
      await expect(page.getByText("Scénario de stress archivé").first()).toBeVisible();
      await expect(page.getByText("Scénario de stress publié").first()).toBeVisible();
      expect(consoleProblems).toEqual([]);
    },
  );
});
