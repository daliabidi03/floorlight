import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import {
  ADMIN_ACCOUNT,
  collectConsoleProblems,
  isAgainstRunningStack,
  openAdminSession,
} from "./session";

/**
 * Statistiques (ADM-11) et clients avec leurs performances (ADM-09), sur la plateforme démarrée.
 * Les jours clos sont rangés au démarrage de core-api, avec les vrais droits de son rôle : la limite
 * de ces jours est le début du jour UTC.
 */
test.describe("statistiques sur la plateforme démarrée", ADMIN_ACCOUNT, () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("la vue d'ensemble se lit en nombres, en graphiques et en tableaux", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await openAdminSession(page);
    const statistics = page.waitForResponse(
      (response) => new URL(response.url()).pathname === "/api/v1/admin/statistics",
    );
    await page.goto("/admin/statistics");

    // Les vues des jours clos ont été rafraîchies au démarrage de core-api (REFRESH CONCURRENTLY)
    const body = (await (await statistics).json()) as { closedUntil: string };
    const startOfTodayUtc = new Date();
    startOfTodayUtc.setUTCHours(0, 0, 0, 0);
    expect(new Date(body.closedUntil).getTime()).toBe(startOfTodayUtc.getTime());

    await expect(page.getByText("Clients actifs sur 30 jours")).toBeVisible();
    const orders = page.getByRole("region", { name: "Ordres passés par jour" });
    await expect(
      orders.getByRole("group", { name: "Graphique : ordres passés par jour" }),
    ).toBeVisible();
    await orders.getByText("Voir les données").click();
    await expect(orders.getByRole("table", { name: "Ordres passés par jour" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Répartition des rendements" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Usage des modules" })).toContainText(
      "Comptes et connexions",
    );

    // Les 7 derniers jours : le serveur recalcule, la page garde son cadre
    await page.getByRole("radio", { name: "7 derniers jours" }).click();
    await expect(page.getByText("Ordres passés sur 7 jours")).toBeVisible();

    const accessibility = await analyzeAccessibility(page);
    expect(accessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await page.screenshot({ path: testInfo.outputPath("statistiques.png"), fullPage: true });
    expect(consoleProblems).toEqual([]);
  });

  test("chaque client avec ses performances, et ses portefeuilles un par un", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await openAdminSession(page);
    await page.goto("/admin/statistics");
    await page.getByRole("tab", { name: "Clients et performances" }).click();

    const table = page.getByRole("table", { name: "Clients et leurs performances" });
    // Toute plateforme a au moins le client de démonstration de « task seed »
    await expect(table.getByRole("row").nth(1)).toBeVisible();
    const withPortfolio = table
      .getByRole("button", { name: /^Voir les portefeuilles de / })
      .and(page.locator(":enabled"));
    if ((await withPortfolio.count()) > 0) {
      const name = (await withPortfolio.first().getAttribute("aria-label")) ?? "";
      await withPortfolio.first().click();
      const dialog = page.getByRole("dialog", {
        name: name.replace("Voir les portefeuilles", "Portefeuilles"),
      });
      await expect(dialog.getByRole("table")).toBeVisible();
      await page.keyboard.press("Escape");
    }
    const accessibility = await analyzeAccessibility(page);
    expect(accessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await page.screenshot({
      path: testInfo.outputPath("clients-performances.png"),
      fullPage: true,
    });
    expect(consoleProblems).toEqual([]);
  });
});
