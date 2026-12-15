import { expect, type Page, test } from "@playwright/test";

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
import { mockAdminDashboard } from "./interface-admin-dashboard";
import { auditText, FIRST_SCREEN_WORD_BUDGET } from "./text-audit";

/**
 * Dali en plein écran, comme sur la plateforme : les trois questions par défaut de core-api
 * (`dali/suggestions.json`) et un fournisseur externe nommé. Sans elles, l'écran était mesuré avant
 * leur arrivée, ou sur sa phrase de repli : 129 mots une fois sur deux (EXT-243, D.2).
 */
const DALI_SUGGESTIONS = {
  questions: ["À quoi sert cette page ?", "Comment passer un ordre ?", "C'est quoi la VaR ?"],
  writer: { provider: "Groq", isExternal: true },
};

async function mockDaliSuggestions(page: Page): Promise<void> {
  await page.route("**/api/v1/dali/suggestions**", (route) =>
    route.fulfill({ json: DALI_SUGGESTIONS }),
  );
}

/**
 * Règle n° 1 dans l'application connectée (EXT-87, ADR-064 D5, ADR-065) : en plus des contrôles
 * des pages publiques, aucune phrase de plus de 15 mots et aucun libellé de plus de 3 mots dans le
 * contenu. Chaque route, à 1 440, 768 et 390 px.
 *
 * Toutes les routes de l'inventaire (`audited-screens.ts`) sont auditées : une route ajoutée à
 * l'application y entre d'office.
 */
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
        if (screen.path === "/dali") {
          await mockDaliSuggestions(page);
        }
        await page.goto(screen.path);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        if (screen.path === "/dali") {
          // Mesuré une fois les questions et la phrase du fournisseur arrivées
          await expect(page.getByRole("list", { name: "Questions proposées" })).toBeVisible();
          await expect(page.getByText(/^Votre question part chez Groq/)).toBeVisible();
        }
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
