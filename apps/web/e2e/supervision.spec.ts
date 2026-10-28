import { expect, test } from "@playwright/test";

import { ADMIN_ACCOUNT, isAgainstRunningStack, openAdminSession } from "./session";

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

  test("la page À propos lit la version dans core-api", async ({ page }) => {
    await page.goto("/about");

    const versionDetails = page.locator("#main-content dl");
    await expect(versionDetails).toContainText("Floorlight");
    await expect(versionDetails).toContainText("0.1.0");
    await expect(versionDetails).toContainText("développement");
  });
});
