import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import {
  ADMIN_ACCOUNT,
  collectConsoleProblems,
  isAgainstRunningStack,
  openAdminSession,
} from "./session";

const DAY_MS = 24 * 60 * 60_000;
/** Le rangement de la veille, dans les cinq minutes après minuit UTC, et sa durée : marge de 15 minutes. */
const NIGHTLY_REFRESH_WINDOW_MS = 15 * 60_000;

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
    // Le tableau de bord de l'administrateur lit la même route : on le quitte d'abord, pour que la
    // réponse attendue soit bien celle de la page des statistiques
    await page.goto("about:blank");
    const statistics = page.waitForResponse(
      (response) => new URL(response.url()).pathname === "/api/v1/admin/statistics",
    );
    await page.goto("/admin/statistics");

    // Les vues des jours clos ont été rafraîchies au démarrage de core-api (REFRESH CONCURRENTLY)
    const body = (await (await statistics).json()) as { closedUntil: string };
    const startOfTodayUtc = new Date();
    startOfTodayUtc.setUTCHours(0, 0, 0, 0);
    // Puis dès qu'un jour UTC s'est clos (DailyStatisticsRefresh vérifie toutes les cinq minutes,
    // même après une nuit de veille : ADR-109 D22) ; entre minuit et ce rafraîchissement,
    // la veille est encore la dernière journée close (constaté le 04/11/2026, test lancé à minuit)
    const accepted = [startOfTodayUtc.getTime()];
    if (Date.now() - startOfTodayUtc.getTime() < NIGHTLY_REFRESH_WINDOW_MS) {
      accepted.push(startOfTodayUtc.getTime() - DAY_MS);
    }
    expect(accepted).toContain(new Date(body.closedUntil).getTime());

    await expect(page.getByText("Clients actifs sur 30 jours")).toBeVisible();
    const orders = page.getByRole("region", { name: "Ordres passés par jour" });
    // Le graphique, ou la ligne qui le remplace quand la période n'a aucun ordre (EXT-242 : la base
    // de démonstration n'a aucun client réel, ADR-109 D20)
    await expect(
      orders
        .getByRole("group", { name: "Graphique : ordres passés par jour" })
        .or(orders.getByText("Aucun ordre sur la période")),
    ).toBeVisible();
    await orders.getByText("Voir les données").click();
    await expect(orders.getByRole("table", { name: "Ordres passés par jour" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Répartition des rendements" })).toBeVisible();
    // Les actions par module, ou la ligne qui le dit quand la population n'en a aucune (ADR-109 D20)
    await page
      .getByText("Volumes, activité des modules et alertes de risque", { exact: true })
      .click();
    const modules = page.getByRole("region", { name: "Usage des modules" });
    await expect(
      modules
        .getByRole("list", { name: "Usage des modules" })
        .filter({ hasText: "Comptes et connexions" })
        .or(modules.getByText("Aucune action sur la période")),
    ).toBeVisible();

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

  test("l'Arène : concours, inscrits et défis réussis, recomptés par population", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await openAdminSession(page);
    // L'onglet vit dans l'adresse : un lien y mène directement
    await page.goto("/admin/statistics?onglet=arene");
    await expect(page.getByRole("tab", { name: "Arène", selected: true })).toBeVisible();
    await expect(page.getByText("Concours en cours")).toBeVisible();
    // Les concours, ou l'état vide expliqué sur une plateforme neuve (aucun parcours de l'Arène avant)
    await expect(
      page
        .getByRole("table", { name: "Concours de l'Arène" })
        .or(page.getByText("Aucun concours sur la période")),
    ).toBeVisible();
    // Chaque défi du catalogue, même sans réussite
    await expect(
      page.getByRole("list", { name: "Défis réussis" }).getByRole("listitem"),
    ).toHaveCount(9);

    // Les seuls clients de démonstration : le serveur recompte
    const demo = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === "/api/v1/admin/statistics/arena" &&
        url.searchParams.get("population") === "DEMO"
      );
    });
    await page.getByLabel("Clients comptés").selectOption("DEMO");
    expect((await demo).ok()).toBe(true);
    await expect(page.getByText("Concours en cours")).toBeVisible();

    const accessibility = await analyzeAccessibility(page);
    expect(accessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await page.screenshot({ path: testInfo.outputPath("statistiques-arene.png"), fullPage: true });
    expect(consoleProblems).toEqual([]);
  });

  test("chaque client avec ses performances, et ses portefeuilles un par un", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await openAdminSession(page);
    await page.goto("/admin/statistics");
    await page.getByRole("tab", { name: "Clients et performances" }).click();

    // Les comptes créés par « task seed » sont des comptes de test (ADR-109 D4) : la page s'ouvre
    // sur les clients réels (EXT-241), qu'une base de démonstration n'a pas (ADR-109 D20)
    const testAccounts = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === "/api/v1/admin/client-performances" &&
        url.searchParams.get("population") === "TEST"
      );
    });
    await page.getByLabel("Clients", { exact: true }).selectOption("TEST");
    await page.getByRole("button", { name: "Filtrer" }).click();
    expect((await testAccounts).ok()).toBe(true);
    const table = page.getByRole("table", { name: "Clients et leurs performances" });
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
