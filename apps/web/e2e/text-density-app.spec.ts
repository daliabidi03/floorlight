import { expect, test } from "@playwright/test";

import { adminScreens, type AuditedScreen, clientScreens } from "./audited-screens";
import { mockAcademy } from "./interface-academy";
import { mockAdvancedStrategies } from "./interface-advanced-strategies";
import { mockAi } from "./interface-ai";
import { INTERFACE_COMPETITION_ID, mockArena } from "./interface-arena";
import { INTERFACE_GAME_RUN_ID, mockGameRoom } from "./interface-game-room";
import { INTERFACE_PORTFOLIO_ID, mockPortfolios } from "./interface-portfolios";
import { INTERFACE_RUN_ID, mockScenarios } from "./interface-scenarios";
import { mockTrading } from "./interface-trading";
import { isAgainstRunningStack, mockGlossary, openAdminSession } from "./session";
import { auditText, FIRST_SCREEN_WORD_BUDGET } from "./text-audit";

/**
 * Règle n° 1 dans l'application connectée (EXT-87, ADR-064 D5, ADR-065) : en plus des contrôles
 * des pages publiques, aucune phrase de plus de 15 mots et aucun libellé de plus de 3 mots dans le
 * contenu. Chaque route, à 1 440, 768 et 390 px.
 *
 * Les routes entrent dans `AUDITED_PATHS` au fil de leur refonte (lot 2) ; à la fin du lot, toutes
 * y sont. `INVENTAIRE=1` audite toutes les routes, pour mesurer ce qui reste.
 */
const WIDTHS = [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
];

const ALL_SCREENS: AuditedScreen[] = [
  ...clientScreens({
    portfolioPath: `/portfolios/${INTERFACE_PORTFOLIO_ID}`,
    scenarioRunPath: `/academy/scenarios/runs/${INTERFACE_RUN_ID}`,
    gameRunPath: `/game-room/runs/${INTERFACE_GAME_RUN_ID}`,
  }),
  ...adminScreens({
    learnerPath: "/academy/learners",
    competitionPath: `/arena/competitions/${INTERFACE_COMPETITION_ID}`,
  }),
].filter(
  (screen, index, screens) => screens.findIndex((other) => other.path === screen.path) === index,
);

/** Les routes de l'application déjà conformes : la liste grandit, elle ne rétrécit jamais. */
const AUDITED_PATHS = new Set<string>(["/dashboard"]);

const isInventory = process.env.INVENTAIRE === "1";
const SCREENS = isInventory
  ? ALL_SCREENS
  : ALL_SCREENS.filter((screen) => AUDITED_PATHS.has(screen.path));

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
          .soft(report.firstScreenWords, "mots au premier écran")
          .toBeLessThanOrEqual(FIRST_SCREEN_WORD_BUDGET);
      });
    }
  });
}
