import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { ADMIN_ACCOUNT, collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/**
 * Gestion des scénarios de marché (ADM-10) : l'administrateur écrit un scénario à partir du krach,
 * le retrouve jouable dans l'Académie, puis l'archive (rien n'est supprimé ; un scénario archivé ne
 * se lance plus).
 */
test.describe(
  "scénarios de marché, administration, sur la plateforme démarrée",
  ADMIN_ACCOUNT,
  () => {
    test.skip(
      !isAgainstRunningStack,
      "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.",
    );

    test("l'administrateur écrit un scénario, le voit jouable, puis l'archive", async ({
      page,
    }, testInfo) => {
      const consoleProblems = collectConsoleProblems(page);
      const code = `essai-${String(Date.now())}`;
      const title = `Krach d'essai ${code.slice(-6)}`;
      await signIn(page, "admin@floorlight.test");
      await page.goto("/admin/market-scenarios");

      await expect(page.getByRole("table", { name: "Scénarios de marché" })).toContainText(
        "Le krach",
      );
      await page.getByRole("button", { name: "Nouveau scénario" }).click();
      const dialog = page.getByRole("dialog", { name: "Nouveau scénario" });
      await dialog.getByRole("textbox", { name: /Code/ }).fill(code);
      await dialog.getByRole("textbox", { name: "Titre", exact: true }).fill(title);
      const axe = await analyzeAccessibility(page);
      expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
      await dialog.getByRole("button", { name: "Enregistrer le scénario" }).click();
      await expect(dialog).toBeHidden();

      await page.getByRole("textbox", { name: "Chercher un scénario" }).fill(code);
      // La recherche ne garde que le nouveau scénario : l'en-tête et une ligne
      const table = page.getByRole("table", { name: "Scénarios de marché" });
      await expect(table.getByRole("row")).toHaveCount(2);
      await expect(table.getByRole("row", { name: new RegExp(title) })).toContainText("Jouable");
      await page.screenshot({
        path: testInfo.outputPath("scenarios-administration.png"),
        fullPage: true,
      });

      await page.goto("/academy/scenarios");
      // Au-delà de six scénarios inventés, les suivants s'ouvrent d'un clic (EXT-245)
      await expect(page.getByRole("region", { name: "Scénarios inventés" })).toBeVisible();
      const more = page.getByRole("button", { name: /^Voir \d+ autres? scénarios?$/ });
      if (await more.isVisible()) {
        await more.click();
      }
      await expect(page.getByRole("heading", { level: 3, name: title })).toBeVisible();

      await page.goto("/admin/market-scenarios");
      await page.getByRole("textbox", { name: "Chercher un scénario" }).fill(code);
      await page.getByRole("button", { name: `Archiver ${title}` }).click();
      await expect(page.getByRole("row", { name: new RegExp(title) })).toContainText("Archivé");
      await page.goto("/academy/scenarios");
      await expect(
        page.getByRole("heading", { level: 3, name: "Le krach", exact: true }),
      ).toBeVisible();
      await expect(page.getByRole("heading", { level: 2, name: title })).toHaveCount(0);
      expect(consoleProblems).toEqual([]);
    });
  },
);
