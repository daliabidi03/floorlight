import { expect, test } from "@playwright/test";

import { adminScreens, type AuditedScreen, clientScreens } from "./audited-screens";
import { mockAcademy } from "./interface-academy";
import { mockAdvancedStrategies } from "./interface-advanced-strategies";
import { INTERFACE_STRESS_RUN_ID, mockAi } from "./interface-ai";
import { INTERFACE_COMPETITION_ID, mockArena } from "./interface-arena";
import { INTERFACE_GAME_RUN_ID, mockGameRoom } from "./interface-game-room";
import { INTERFACE_PORTFOLIO_ID, mockPortfolios } from "./interface-portfolios";
import { INTERFACE_RUN_ID, mockScenarios } from "./interface-scenarios";
import { mockTrading } from "./interface-trading";
import { isAgainstRunningStack, mockGlossary, openAdminSession } from "./session";
import { ADMIN_DASHBOARD_READS, mockAdminDashboard } from "./interface-admin-dashboard";
import { auditText, FIRST_SCREEN_WORD_BUDGET } from "./text-audit";

/**
 * Règle n° 1 dans l'application connectée (EXT-87, ADR-064 D5, ADR-065) : en plus des contrôles
 * des pages publiques, aucune phrase de plus de 15 mots et aucun libellé de plus de 3 mots dans le
 * contenu. Chaque route, à 1 440, 768 et 390 px.
 *
 * Toutes les routes de l'inventaire (`audited-screens.ts`) sont auditées : une route ajoutée à
 * l'application y entre d'office.
 */
/** Plus que la mesure n'attendait avant EXT-243 : les lectures arrivent après le titre. */
const SLOW_READ_MS = 1_500;

const WIDTHS = [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
];

const SCREENS: AuditedScreen[] = [
  ...clientScreens({
    portfolioPath: `/portfolios/${INTERFACE_PORTFOLIO_ID}`,
    scenarioRunPath: `/academy/scenarios/runs/${INTERFACE_RUN_ID}`,
    gameRunPath: `/game-room/runs/${INTERFACE_GAME_RUN_ID}`,
  }),
  ...adminScreens({
    learnerPath: "/academy/learners",
    competitionPath: `/arena/competitions/${INTERFACE_COMPETITION_ID}`,
    stressRunPath: `/stress-testing/results/${INTERFACE_STRESS_RUN_ID}`,
  }),
].filter(
  (screen, index, screens) => screens.findIndex((other) => other.path === screen.path) === index,
);

for (const viewport of WIDTHS) {
  test.describe(`application, peu de texte — ${String(viewport.width)} px`, () => {
    test.use({ viewport });
    test.skip(isAgainstRunningStack, "Interface seule : les réponses simulées de chaque écran.");

    for (const screen of SCREENS) {
      test(`${screen.name} (${screen.path})`, async ({ page }) => {
        await mockGlossary(page);
        await Promise.all([
          mockPortfolios(page),
          mockTrading(page),
          mockAcademy(page),
          mockArena(page),
          mockGameRoom(page),
          mockScenarios(page),
          mockAi(page),
          mockAdvancedStrategies(page),
        ]);
        await openAdminSession(page);
        if (screen.path === "/dashboard") {
          // Le pilotage lit quatre blocs : chacun a sa réponse (EXT-243, D.2)
          await mockAdminDashboard(page);
        }
        await page.goto(screen.path);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await page.waitForLoadState("networkidle");
        await page.evaluate(() => document.fonts.ready);

        const report = await auditText(page, { isApp: true, expectsHeader: true });

        expect.soft(report.overlaps, "textes qui se chevauchent").toEqual([]);
        expect.soft(report.cutTexts, "textes coupés").toEqual([]);
        expect.soft(report.smallTexts, "textes sous 12 px").toEqual([]);
        expect.soft(report.tightLines, "interlignes sous 1,4").toEqual([]);
        expect.soft(report.headerProblems, "en-tête commun").toEqual([]);
        expect.soft(report.longSentences, "phrases de plus de 15 mots").toEqual([]);
        expect.soft(report.longLabels, "libellés de plus de 3 mots").toEqual([]);
        expect
          .soft(
            report.firstScreenWords,
            `mots au premier écran : ${report.firstScreenTexts.join(" | ")}`,
          )
          .toBeLessThanOrEqual(FIRST_SCREEN_WORD_BUDGET);
      });
    }
  });
}

/**
 * L'échec intermittent d'EXT-242 (§ 6), reproduit (EXT-243, D.2) : les quatre lectures du
 * tableau de bord de l'administrateur arrivent tard, et la mesure attend leurs réponses. Sans les
 * réponses simulées, ces lectures échouaient, et la mesure prise après les nouvelles tentatives
 * comptait les messages d'erreur : plus de mots que le budget.
 */
test.describe("tableau de bord de l'administrateur, lectures lentes", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test.skip(isAgainstRunningStack, "Interface seule : les réponses simulées de chaque écran.");

  test("reste sous le budget de mots quand ses lectures arrivent après le titre", async ({
    page,
  }) => {
    await mockGlossary(page);
    await Promise.all([mockPortfolios(page), mockTrading(page), mockAi(page)]);
    await openAdminSession(page);
    await mockAdminDashboard(page, SLOW_READ_MS);
    const responses = ADMIN_DASHBOARD_READS.map((address) =>
      page.waitForResponse((response) => address.test(response.url()) && response.ok()),
    );

    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await Promise.all(responses);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    const report = await auditText(page, { isApp: true, expectsHeader: true });

    await expect(page.getByText("Impossible d'afficher ces données")).toHaveCount(0);
    expect(
      report.firstScreenWords,
      `mots au premier écran : ${report.firstScreenTexts.join(" | ")}`,
    ).toBeLessThanOrEqual(FIRST_SCREEN_WORD_BUDGET);
  });
});
