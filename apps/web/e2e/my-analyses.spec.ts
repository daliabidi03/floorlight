import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/**
 * Mes analyses sur la plateforme démarrée (EXT-234) : l'historique reste la fonction principale, et
 * l'analyse choisie s'ouvre à côté, avec son origine (IA ou manuelle), ses chiffres et le lien vers
 * la fiche de son instrument.
 */
test.describe("mes analyses sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un trader prévisualise une analyse manuelle puis une analyse IA, sans quitter l'historique (EXT-234)", async ({
    page,
  }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "trader@floorlight.test");
    await page.goto("/my-analyses");

    const table = page.getByRole("table", { name: "Toutes mes analyses" });
    await expect(table).toBeVisible();
    // Le backtest d'exemple : une analyse manuelle, ses réglages et le rendement de ses stratégies
    const backtest = "Exemple — quatre stratégies sur KO";
    await table.getByRole("button", { name: `Voir l'aperçu de ${backtest}` }).click();
    const preview = page.getByRole("region", { name: backtest });
    await expect(preview).toContainText("Manuelle");
    await expect(
      preview.getByRole("region", { name: "Rendement de chaque stratégie" }),
    ).toContainText("Momentum");
    await expect(preview.getByRole("link", { name: "Fiche de KO" })).toHaveAttribute(
      "href",
      "/markets/KO",
    );
    await expect(page).toHaveURL(/apercu=BACKTEST-/);

    // L'entraînement de l'agent : une analyse IA, ses rendements face aux références
    await page
      .getByRole("combobox", { name: "Type", exact: true })
      .selectOption({ label: "Agent de trading" });
    const agentButton = table.getByRole("button", { name: /^Voir l'aperçu de / }).first();
    await agentButton.click();
    const agentPreview = page.getByRole("region", { name: /^Agent entraîné sur / });
    // L'origine dite une seule fois : le badge, puis sa phrase (EXT-242)
    await expect(agentPreview).toContainText("IACalculée par un modèle d'IA");
    await expect(agentPreview.getByRole("region", { name: "Rendement sur le test" })).toBeVisible();

    const accessibility = await analyzeAccessibility(page);
    expect(accessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    expect(consoleProblems).toEqual([]);
  });
});
