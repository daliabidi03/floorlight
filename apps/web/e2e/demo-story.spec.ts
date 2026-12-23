import { expect, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";
import { openStoryRateRun } from "./story-runs";

const ANALYST_EMAIL = "analyste@floorlight.test";
const BEGINNER_EMAIL = "debutant@floorlight.test";
const COMPETITION_TITLE = "Concours de la promotion";
const PARTICIPANTS = 5;
/** Sur une plateforme qui vient de redémarrer, la première marge refait le tarif. */
const FIRST_REPORT_TIMEOUT_MS = 60_000;

/**
 * L'histoire de démonstration de `task seed` (NFR-07), telle qu'on la montre : chaque situation
 * se retrouve à l'écran, sans autre préparation.
 */
test.describe("histoire de démonstration sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");
  // Deux parcours par compte de l'histoire, qui partagent son quota (20 requêtes par seconde, rafale
  // de 80, ADR-005 §9) : l'un après l'autre, dans l'ordre du fichier. En parallèle, le compte du
  // débutant recevait des 429 (18/11/2026 : une page de l'application fait 33 à 40 requêtes)
  test.describe.configure({ mode: "default" });

  test("un débutant qui progresse", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, BEGINNER_EMAIL);
    await page.goto("/academy/progress");
    await expect(page.getByRole("progressbar").first()).toBeVisible();
    await expect(page.getByText(/5 sur 5/).first()).toBeVisible();

    await page.goto("/portfolios");
    await page.getByText("Comparer les portefeuilles", { exact: true }).click();
    await expect(page.getByRole("link", { name: /Mes premiers pas/ }).first()).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });

  test("un concours en cours", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, BEGINNER_EMAIL);
    // Chaque page au repos avant la suivante, comme une personne qui lit
    await page.waitForLoadState("networkidle");
    await page.goto("/arena");
    const card = page.getByRole("region", { name: COMPETITION_TITLE }).first();
    await expect(card.getByText("En cours")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await card.getByRole("link").first().click();
    const board = page.getByRole("table", { name: "Classement" });
    await expect(board.getByRole("row")).toHaveCount(PARTICIPANTS + 1);
    expect(consoleProblems).toEqual([]);
  });

  test("une banque fragile face à une hausse des taux", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, ANALYST_EMAIL);
    // « Mes analyses » range chaque type dans son onglet (EXT-29, lot 5)
    const fragileBank = await openStoryRateRun(page);
    await expect(fragileBank).toContainText("Besoin en capital");
    await expect(fragileBank).toContainText("Synthétique");
    expect(consoleProblems).toEqual([]);
  });

  test("un produit d'assurance déficitaire", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, ANALYST_EMAIL);
    await page.goto("/actuarial?onglet=margins");
    await page.getByLabel("Tarif mesuré").selectOption({ label: "Tarif par arbres de décision" });
    await page.getByLabel("Produit mesuré").selectOption({ label: "Auto sans chargement" });
    await expect(page.getByText("Produit déficitaire")).toBeVisible({
      timeout: FIRST_REPORT_TIMEOUT_MS,
    });
    expect(consoleProblems).toEqual([]);
  });
});
