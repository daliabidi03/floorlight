import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import {
  ADMIN_ACCOUNT,
  collectConsoleProblems,
  isAgainstRunningStack,
  openAdminSession,
} from "./session";

const SERVICES = ["core-api", "market-engine", "ai-service", "risk-lab"];

test.describe("Supervision avec des réponses simulées", () => {
  test.skip(
    isAgainstRunningStack,
    "Ces cas d'erreur sont simulés : inutile sur la vraie plateforme.",
  );

  test("distingue un service en ligne, une base en panne et un service injoignable", async ({
    page,
  }) => {
    const healthy = { status: "UP", version: "0.1.0", checks: { database: "UP" } };
    await page.route("**/api/v1/health", (route) =>
      route.fulfill({ json: { ...healthy, service: "core-api" } }),
    );
    await page.route("**/api/v1/market/health", (route) =>
      route.fulfill({
        status: 503,
        json: {
          ...healthy,
          service: "market-engine",
          status: "DOWN",
          checks: { database: "DOWN" },
        },
      }),
    );
    await page.route("**/api/v1/ai/health", (route) => route.abort("connectionrefused"));
    await page.route("**/api/v1/risk-lab/health", (route) =>
      route.fulfill({ status: 502, body: "Bad Gateway" }),
    );
    await openAdminSession(page);

    await page.goto("/admin/supervision");

    await expect(page.getByRole("article", { name: "core-api" })).toContainText("En ligne");
    await expect(page.getByRole("article", { name: "market-engine" })).toContainText(
      "Dépendance en panne",
    );
    await expect(page.getByRole("article", { name: "ai-service" })).toContainText("Injoignable");
    await expect(page.getByRole("article", { name: "risk-lab" })).toContainText("Injoignable");
  });
});

test.describe("Supervision sur la plateforme démarrée (task up)", ADMIN_ACCOUNT, () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple http://localhost:5173.");

  test("les cartes restent en place sur téléphone à l’arrivée des états", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openAdminSession(page);

    let release: () => void = () => undefined;
    const ready = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(/\/api\/v1\/(?:market\/|ai\/|risk-lab\/)?health$/, async (route) => {
      await ready;
      await route.continue();
    });

    const cards = () =>
      page
        .locator("[data-primary] article")
        .evaluateAll((articles) => articles.map((article) => article.getBoundingClientRect().top));
    try {
      await page.goto("/admin/supervision");
      await expect(page.getByText(/vérification des services en cours/)).toBeVisible();
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const before = await cards();
      expect(before).toHaveLength(SERVICES.length);

      release();
      await expect(page.getByText(/les 4 services répondent/)).toBeVisible();
      const after = await cards();
      expect(after.map((top, index) => Math.abs(top - (before[index] ?? Number.NaN)))).toEqual([
        0, 0, 0, 0,
      ]);
    } finally {
      release();
      await page.getByRole("button", { name: /Mon compte/ }).click();
      await page.getByRole("button", { name: "Se déconnecter" }).click();
      await page.waitForURL("**/login*");
    }
  });

  test("les 4 services et leurs bases répondent à travers le gateway", async ({
    page,
  }, testInfo) => {
    await openAdminSession(page);
    await page.goto("/admin/supervision");

    for (const service of SERVICES) {
      await expect(page.getByRole("article", { name: service })).toContainText("En ligne");
    }
    await expect(page.getByText(/les 4 services répondent/)).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath("supervision-plateforme.png"),
      fullPage: true,
    });
  });

  test("mesures des services, sources de données et base, lues en direct (ADM-12)", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await openAdminSession(page);
    await page.goto("/admin/supervision");

    // Prometheus relève chaque service toutes les 15 s : la plateforme tourne depuis bien plus
    const metrics = page.getByRole("region", { name: "Disponibilité, erreurs et latence" });
    await expect(metrics.getByRole("table", { name: "Mesures de chaque service" })).toContainText(
      "core-api",
    );
    await expect(metrics).toContainText(/API au gateway : 95e centile/);
    await page.getByText(/^Sources de données ·/).click();
    const sources = page.getByRole("region", { name: "Les sources de données répondent-elles ?" });
    await expect(sources.getByRole("listitem").filter({ hasText: "Fil des prix" })).toContainText(
      "Répond",
    );
    // Le suivi des requêtes et ses droits (02-suivi-des-requetes.sql) sont en place pour core-api
    const database = page.getByRole("region", { name: "La base de données tient-elle ?" });
    await page.getByText("Examiner les requêtes SQL lentes", { exact: true }).click();
    await expect(
      page.getByRole("table", { name: "Requêtes qui ont pris le plus de temps" }),
    ).toBeVisible();
    await expect(database).toContainText(
      "Chaque exécution et chaque entrée du journal est dans la partition de son mois.",
    );
    const accessibility = await analyzeAccessibility(page);
    expect(accessibility.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await page.screenshot({ path: testInfo.outputPath("supervision-mesures.png"), fullPage: true });
    expect(consoleProblems).toEqual([]);
  });

  test("la page À propos lit la version dans core-api", async ({ page }) => {
    await page.goto("/about");

    const versionDetails = page.locator("#main-content dl").filter({ hasText: "Version" });
    await expect(versionDetails).toContainText("Floorlight");
    await expect(versionDetails).toContainText("0.1.0");
    await expect(versionDetails).toContainText("développement");
  });
});
