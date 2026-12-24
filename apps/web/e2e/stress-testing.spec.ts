import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { ADMIN_ACCOUNT, collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";
import { openStressConfiguration } from "./story-runs";

const ANALYST_EMAIL = "analyste@floorlight.test";
const RUN_TIMEOUT_MS = 30_000;
const GENERATION_TIMEOUT_MS = 30_000;
const COMPARISON_TIMEOUT_MS = 90_000;

/**
 * Stress testing sur la plateforme réelle (ST-00) : un analyste lit le panel de banques, et chaque
 * chiffre mène à son tableau dans le rapport de la BCT.
 */
test.describe("stress testing sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("les hypothèses du calcul sont listées avec leurs sources, à valider (EXT-17)", async ({
    page,
  }) => {
    await signIn(page, ANALYST_EMAIL);
    await page.goto("/stress-testing");
    // La bibliothèque est repliée sous le terminal (EXT-223)
    await page.getByRole("button", { name: "Bibliothèque" }).click();
    await page.getByRole("tab", { name: "Modèles" }).click();

    const table = page.getByRole("table", { name: "Hypothèses du stress test et leurs sources" });
    await expect(table.getByRole("row", { name: /Duration modifiée/ })).toContainText("3,0 ans");
    await expect(table.getByRole("row", { name: /alpha/ })).toContainText("IFSB GN-4");
    await expect(page.getByText("Hypothèse à valider par l'encadrant")).toBeVisible();
  });

  // Par l'administrateur : la démo enregistre un vrai stress test, qui ne doit pas se mêler aux
  // analyses de l'histoire de démonstration de l'analyste (demo-story.spec.ts)
  test(
    "compris en 5 secondes : la phrase, les quatre étapes, la démo guidée et son verdict (EXT-91)",
    ADMIN_ACCOUNT,
    async ({ page }) => {
      const consoleProblems = collectConsoleProblems(page);
      await signIn(page, "admin@floorlight.test");
      await page.goto("/stress-testing");
      // Le guide et la démonstration s'ouvrent dans un panneau, depuis l'en-tête (EXT-212)
      await page.getByRole("button", { name: "Guide & Documentation" }).click();

      const intro = page.locator("section[aria-labelledby='stress-en-bref']");
      await expect(
        intro.getByText("On simule une crise sur une banque pour voir si elle reste solide."),
      ).toBeVisible();
      const chain = intro.getByRole("list", { name: "Le principe d'un stress test" });
      await expect(chain.getByRole("listitem").filter({ hasText: "Étape" })).toHaveCount(4);
      await expect(
        chain.getByRole("list", { name: "Les trois origines d'un scénario" }).getByRole("listitem"),
      ).toHaveCount(3);

      await intro.getByRole("button", { name: "Démo guidée" }).click();
      await expect(chain).toContainText("vues comme une seule", { timeout: RUN_TIMEOUT_MS });
      for (let step = 1; step < 4; step += 1) {
        await intro.getByRole("button", { name: "Étape suivante" }).click();
      }
      await expect(chain).toContainText(/(Résiste|Résiste de justesse|Fragile) : /);
      const verdict = intro.getByRole("article", { name: /Banques conventionnelles tunisiennes/ });
      await expect(verdict).toContainText(/Résiste|Fragile/);
      await expect(verdict).toContainText("Minimum réglementaire");
      const axe = await analyzeAccessibility(page);
      expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
      expect(consoleProblems).toEqual([]);
    },
  );

  test("du panel à la page du rapport de la BCT", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, ANALYST_EMAIL);
    await page.goto("/stress-testing");
    // La bibliothèque est repliée sous le terminal (EXT-223)
    await page.getByRole("button", { name: "Bibliothèque" }).click();
    await page.getByRole("tab", { name: "Banques" }).click();

    const islamic = page.getByRole("table", { name: "Banques islamiques du panel" });
    await expect(islamic).toContainText("Banques islamiques tunisiennes (3)");
    await expect(islamic).toContainText("Non performants");
    await expect(
      page.getByRole("table", { name: "Banques conventionnelles du panel" }),
    ).toContainText("Créances classées");

    await islamic.getByRole("button", { name: "Banques islamiques tunisiennes (3)" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Fonds propres");
    await dialog.getByRole("button", { name: "Ce que publie la BCT" }).click();
    await expect(dialog).toContainText("Tableau");
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    expect(consoleProblems).toEqual([]);
  });

  test("d'un scénario à la perte de solvabilité de chaque type de banque", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, ANALYST_EMAIL);
    await page.goto("/stress-testing");
    await openStressConfiguration(page);

    // Les scénarios sont dans le tiroir « Paramètres » de la case du scénario (EXT-215)
    await page.getByRole("button", { name: "Paramètres" }).click();
    await page.getByRole("tab", { name: "Scénarios publiés" }).click();
    await page.getByRole("button", { name: "Hausse des taux", exact: true }).click();
    await page.getByRole("button", { name: "Chocs simultanés", exact: true }).click();
    await page.keyboard.press("Escape");
    // L'écran montre d'abord le dernier résultat ; le nouveau le remplace, et remet ses choix à zéro.
    // La liste n'est relue qu'à la fin du calcul : c'est elle qui dit que le nouveau résultat arrive.
    const listRefreshed = page.waitForResponse(
      (response) =>
        response.request().method() === "GET" &&
        new URL(response.url()).pathname === "/api/v1/risk-lab/stress-tests",
      { timeout: RUN_TIMEOUT_MS },
    );
    await page.getByRole("button", { name: "Lancer le test" }).click();
    await listRefreshed;
    // Prêt : l'espace de résultats de ce test (EXT-176)
    await page.waitForURL(/\/stress-testing\/results\//, { timeout: RUN_TIMEOUT_MS });
    await page.waitForLoadState("networkidle");
    // EXT-223 : l'espace XAI et les données détaillées sont lus à l'approche ; chaque banque, avant
    // et après, est dans l'onglet « Résultats complets »
    await page.getByText("Explorer les données du stress test", { exact: true }).click();
    await page.getByRole("tab", { name: "Résultats complets" }).click();

    const result = page.getByRole("table", {
      name: "Avant et après le scénario : Wifak Bank",
    });
    await expect(result).toBeVisible({ timeout: RUN_TIMEOUT_MS });
    await expect(result).toContainText("Ratio de solvabilité");
    await expect(result).toContainText("Financements non performants");
    await expect(page.getByText(/dépôts participatifs absorbent/)).toBeVisible();
    await expect(
      page.getByRole("table", { name: "Avant et après le scénario : BIAT" }),
    ).toContainText("Créances classées");

    await page.getByRole("tab", { name: "Valeurs annuelles" }).click();
    await expect(
      page.getByRole("heading", { name: "Comment chaque indicateur évolue" }),
    ).toBeVisible();
    await page.getByRole("combobox", { name: "Indicateur" }).selectOption("NPL_RATIO");
    await page.getByRole("tab", { name: "Par type de banque" }).click();
    await expect(page.getByRole("table", { name: "Comparaison par type de banque" })).toContainText(
      "Islamiques",
    );
    await page.getByText("Comparer les banques et expliquer les pertes", { exact: true }).click();
    const questions = page.getByRole("region", { name: "Explainable AI & vulnérabilité" });
    await expect(questions.getByText(/explique \d+\s% de la baisse de solvabilité/)).toBeVisible({
      timeout: 15_000,
    });
    await expect(questions.getByText(/Le canal .* pèse le plus/)).toBeVisible();
    await expect(
      questions.getByRole("heading", {
        name: "Qu'est-ce qui sépare une banque conventionnelle d'une banque islamique ?",
      }),
    ).toBeVisible();
    // EXT-181 : les banques par défaut de l'analyste sont la BIAT et Wifak Bank, deux vraies banques
    await questions.getByLabel("Seconde banque").selectOption("TN-WIFAK");
    // Les facteurs de l'écart, relus pour la banque choisie (la phrase de la carte est derrière ⓘ)
    await expect(questions.getByRole("list", { name: /^Wifak Bank par rapport à / })).toBeVisible();

    const report = page.waitForEvent("download");
    // Le rapport PDF est dans l'en-tête du terminal (EXT-212)
    await page.getByRole("button", { name: /^Exporter le rapport/ }).click();
    expect((await report).suggestedFilename()).toBe("stress-test-rapport.pdf");

    await page.goto("/my-analyses");
    // « Mes analyses » range chaque type dans son onglet (EXT-29, lot 5)
    await page.getByRole("tab", { name: "Stress tests" }).click();
    await expect(page.getByRole("table", { name: "Mes stress tests" })).toContainText(
      "Chocs simultanés",
    );
    expect(consoleProblems).toEqual([]);
  });

  test("composer, générer et classer des scénarios", async ({ page }) => {
    test.setTimeout(test.info().timeout + GENERATION_TIMEOUT_MS);
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, ANALYST_EMAIL);
    await page.goto("/stress-testing");
    // La bibliothèque est repliée sous le terminal (EXT-223)
    await page.getByRole("button", { name: "Bibliothèque" }).click();
    await page.getByRole("tab", { name: "Scénarios" }).click();

    const heatmap = page.getByRole("table", { name: "Scénarios et indicateurs" });
    await expect(heatmap).toContainText("Crise de 2008");
    await expect(heatmap).toContainText("Ratio de solvabilité");

    const ranking = page.getByRole("table", { name: "Scénarios classés pour cette banque" });
    await expect(ranking).toContainText("Crise de 2008");
    await expect(ranking).toContainText("La solvabilité perd");

    const name = `Essai ${String(Date.now())}`;
    await page.getByLabel("Nom du scénario").fill(name);
    await page.getByLabel("Repartir d'un modèle").selectOption("RECESSION");
    await page.getByRole("button", { name: "Enregistrer le scénario" }).click();
    await expect(page.getByRole("region", { name: "Mes scénarios" })).toContainText(name);

    await page.getByRole("button", { name: "Lancer le test inversé" }).click();
    await expect(page.getByText("Scénario généré")).toBeVisible({ timeout: GENERATION_TIMEOUT_MS });
    await expect(page.getByRole("region", { name: "Mes scénarios" })).toContainText("Inversé");
    await page
      .getByRole("button", { name: /^Retirer Inversé/ })
      .first()
      .click();

    await page.getByRole("button", { name: `Retirer ${name}` }).click();
    await expect(page.getByRole("region", { name: "Mes scénarios" })).not.toContainText(name);
    expect(consoleProblems).toEqual([]);
  });

  test("trois familles de modèles jugées sur la crise de 2008", async ({ page }) => {
    test.setTimeout(test.info().timeout + COMPARISON_TIMEOUT_MS);
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, ANALYST_EMAIL);
    await page.goto("/stress-testing");
    // La bibliothèque est repliée sous le terminal (EXT-223)
    await page.getByRole("button", { name: "Bibliothèque" }).click();
    await page.getByRole("tab", { name: "Modèles" }).click();

    await page.getByRole("button", { name: "Comparer les modèles" }).click();

    const scores = page.getByRole("table", {
      name: "Mesures des modèles : Variation des créances classées",
    });
    await expect(scores).toContainText("Forêt aléatoire", { timeout: COMPARISON_TIMEOUT_MS });
    await expect(scores).toContainText("Réseau de neurones");
    await expect(scores).toContainText("Régression linéaire");
    await expect(page.getByText(/référence/).first()).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });

  test("le panel n'est pas public", async ({ request }) => {
    expect((await request.get("/api/v1/risk-lab/banks")).status()).toBe(401);
  });
});
