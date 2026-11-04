import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/**
 * Clients de démonstration (étape E, ADR-017) sur la plateforme démarrée, après `task seed:demo`.
 * Le rejeu demande l'historique réel importé (`task data:import`) : la CI ne l'a pas, et ce
 * parcours s'y met de côté en le disant. Le rejeu lui-même est vérifié en CI par
 * `DemoReplayIntegrationTest` (core-api, vrai PostgreSQL).
 */
test.describe("clients de démonstration sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("l'administrateur les voit étiquetés, et l'un d'eux retrouve ses six mois d'historique @admin", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");
    await page.goto("/admin/users");
    // Les e-mails sont chiffrés en base : la recherche porte sur le pseudonyme. Les lignes sont
    // comptées une fois la réponse filtrée arrivée, pas sur la liste d'avant
    const filtered = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === "/api/v1/admin/users" &&
        url.searchParams.get("query") === "Démo Prudent" &&
        url.searchParams.get("status") === "ACTIVE"
      );
    });
    await page.getByLabel("Rechercher un compte").fill("Démo Prudent");
    // Les cohortes retirées sont désactivées : on se connecte comme un client de la cohorte active
    await page.getByRole("button", { name: /^Filtres avancés/ }).click();
    await page.getByLabel("Statut").selectOption("ACTIVE");
    await filtered;
    const table = page.getByRole("table", { name: "Comptes utilisateurs" });
    const demoRows = table.getByRole("row").filter({ hasText: "Démonstration" });
    // La liste filtrée est affichée : des lignes, ou l'état vide sans client de démonstration
    await expect(
      table.getByRole("row").nth(1).or(page.getByText("Aucun compte ne correspond")),
    ).toBeVisible();
    const demoCount = await demoRows.count();
    test.skip(
      demoCount === 0,
      "Aucun client de démonstration : lancer « task seed:demo » (ADR-017).",
    );

    // Chaque client de démonstration est étiqueté ; son e-mail est dans le domaine réservé .test
    const firstDemo = demoRows.first();
    await expect(firstDemo).toContainText(
      /^.*Démo (Prudent|Actif|Débutant|Spéculatif|Diversifié) \d{3}/,
    );
    const email = await firstDemo
      .getByText(/@clients\.floorlight\.test$/)
      .first()
      .innerText();
    const accessibility = await analyzeAccessibility(page);
    expect(accessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await page.screenshot({
      path: testInfo.outputPath("clients-demonstration.png"),
      fullPage: true,
    });
    expect(consoleProblems).toEqual([]);

    // Connecté comme ce client : son compte le dit, son journal remonte aux mois rejoués
    await page.context().clearCookies();
    await signIn(page, email.trim());
    await page.getByRole("button", { name: /^Mon compte : Démo / }).click();
    await expect(page.getByRole("dialog")).toContainText("Démonstration");
    await page.keyboard.press("Escape");
    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Portefeuilles" })
      .click();
    await page
      .getByRole("link", { name: /^Portefeuille (USD|EUR|TND)/ })
      .first()
      .click();
    const journal = page.getByRole("table", { name: "Journal des mouvements de liquidités" });
    await expect(journal).toBeVisible();
    // Le plus récent d'abord, 10 lignes par page : le capital de départ est sur la dernière page,
    // versé pendant les premières semaines rejouées (mai à juillet 2026)
    const nextPage = page.getByRole("button", { name: "Suivante" });
    while (await nextPage.isEnabled()) {
      await nextPage.click();
    }
    await expect(journal).toContainText(/\d{2}\/0[5-7]\/2026/);
    await page.screenshot({
      path: testInfo.outputPath("client-demonstration.png"),
      fullPage: true,
    });
  });
});
