import { expect, test } from "@playwright/test";

import { PUBLIC_SCREENS } from "./audited-screens";
import { mockHome } from "./interface-home";
import { isAgainstRunningStack } from "./session";
import { auditText, FIRST_SCREEN_WORD_BUDGET } from "./text-audit";

/**
 * Règle n° 1 de la demande du 12/11/2026 (EXT-87, ADR-064 D5) : peu de texte, jamais serré. Chaque
 * route, à 1 440, 768 et 390 px : aucun chevauchement, aucun texte coupé, aucun texte sous 12 px,
 * un interligne de 1,4 au moins, 120 mots au plus au premier écran, l'en-tête commun complet.
 *
 * Interface seule (dans `task check`, bloquant) : les routes publiques et leurs réponses simulées ;
 * sur la plateforme réelle (E2E_BASE_URL), les mêmes routes avec les vraies données.
 * Les écrans de l'application rejoignent cette liste au fil du lot 2, page par page.
 */
const WIDTHS = [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
];

/** L'accueil a son ouverture à la place de l'en-tête commun (EXT-86). */
const PAGES_WITHOUT_COMMON_HEADER = new Set(["/"]);

for (const viewport of WIDTHS) {
  test.describe(`peu de texte, jamais serré — ${String(viewport.width)} px`, () => {
    test.use({ viewport });

    for (const screen of PUBLIC_SCREENS) {
      test(`${screen.name} (${screen.path})`, async ({ page }) => {
        // Sur la plateforme réelle, les vraies données ; sinon, les réponses simulées
        if (!isAgainstRunningStack) {
          await mockHome(page);
        }
        await page.goto(screen.path);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        // Les données simulées arrivent, les polices sont prêtes : la page ne bouge plus
        await page.waitForLoadState("networkidle");
        await page.evaluate(() => document.fonts.ready);

        const report = await auditText(page, {
          isApp: false,
          expectsHeader: !PAGES_WITHOUT_COMMON_HEADER.has(screen.path.split("?")[0] ?? ""),
        });

        expect.soft(report.overlaps, "textes qui se chevauchent").toEqual([]);
        expect.soft(report.cutTexts, "textes coupés").toEqual([]);
        expect.soft(report.smallTexts, "textes sous 12 px").toEqual([]);
        expect.soft(report.tightLines, "interlignes sous 1,4").toEqual([]);
        expect.soft(report.headerProblems, "en-tête commun").toEqual([]);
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
