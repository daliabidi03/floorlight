import { writeFile } from "node:fs/promises";

import { expect, type Page, test, type TestInfo } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { INTERFACE_RUN_ID } from "./interface-scenarios";
import { marketOrder } from "./orders";
import {
  loadShift,
  type MainThreadTask,
  pageLongTasks,
  renderingReport,
  startRenderingWatch,
  traceMainThread,
  watchLoadShifts,
} from "./rendering";
import { isAgainstRunningStack, signIn, signInAsNewClient } from "./session";

/**
 * Tous les écrans, en sombre et en clair, sur la plateforme démarrée (feuille de route, étape 2d ;
 * NFR-02, UI-01) :
 * - WCAG 2.2 AA (axe-core), une fois les animations finies ;
 * - pendant 1,5 s d'animations en direct (bandeau, prix, planète) : aucune tâche longue de plus de
 *   50 ms, aucun décalage de mise en page ;
 * - au chargement, depuis le premier rendu : décalage cumulé (CLS) au plus 0,1, le seuil « bon »
 *   des Core Web Vitals ; zéro sur les pages publiques (polices préchargées, ADR-013 D9).
 * Le relevé de chaque écran est joint au rapport.
 */
const THEMES = [
  { name: "sombre", value: "dark" },
  { name: "clair", value: "light" },
] as const;
type Theme = (typeof THEMES)[number];

/** Seuil « bon » du décalage cumulé de mise en page (Core Web Vitals). */
const GOOD_LAYOUT_SHIFT = 0.1;
/** Durée d'observation des animations en direct. */
const LIVE_WATCH_MS = 1500;

interface Screen {
  name: string;
  path: string;
  /** Pages publiques : polices préchargées et squelettes à la bonne taille, aucun décalage. */
  isPublic?: boolean;
}

interface ScreenReport {
  screen: string;
  theme: string;
  loadShift: number;
  liveShift: number;
  /** Ce qui a bougé pendant les animations (élément, positions avant et après). */
  shiftedElements: string[];
  longTasks: number[];
  /** Les mêmes tâches vues par la trace de Chromium : durée réelle et temps de processeur. */
  tracedTasks: MainThreadTask[];
}

async function setTheme(page: Page, theme: Theme) {
  const current = await page.evaluate(() => document.documentElement.dataset.theme);
  if (current !== theme.value) {
    await page
      .getByRole("button", { name: /Passer au thème/ })
      .first()
      .click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme.value);
  }
}

async function checkScreens(page: Page, testInfo: TestInfo, screens: Screen[], theme: Theme) {
  const reports: ScreenReport[] = [];
  for (const screen of screens) {
    await page.goto(screen.path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    const shiftAtLoad = await loadShift(page);

    const results = await analyzeAccessibility(page);
    expect(results.violations, `${screen.name} (${theme.name})`).toEqual([]);

    await startRenderingWatch(page);
    const tracedTasks = await traceMainThread(page, LIVE_WATCH_MS);
    const live = await renderingReport(page);
    reports.push({
      screen: screen.name,
      theme: theme.name,
      loadShift: Number(shiftAtLoad.toFixed(5)),
      liveShift: Number(live.layoutShift.toFixed(5)),
      shiftedElements: live.shiftedElements,
      longTasks: live.longTasks,
      tracedTasks,
    });
  }
  const file = testInfo.outputPath(`rendu-${theme.name}.json`);
  await writeFile(file, JSON.stringify(reports, null, 2));
  await testInfo.attach(`rendu-${theme.name}`, { path: file, contentType: "application/json" });
  for (const report of reports) {
    const where = `${report.screen} (${report.theme})`;
    // Tâche longue = plus de 50 ms de processeur de la page (ADR-013 D11) ; les durées réelles
    // (API Long Tasks, trace) accompagnent l'échec
    expect(
      pageLongTasks(report.tracedTasks),
      `tâches longues pendant les animations : ${where} · durées réelles ${JSON.stringify(report.longTasks)} · trace ${JSON.stringify(report.tracedTasks)}`,
    ).toEqual([]);
    expect(
      report.liveShift,
      `décalage pendant les animations : ${where} · ${report.shiftedElements.join(" | ")}`,
    ).toBe(0);
    const isPublic = screens.find((screen) => screen.name === report.screen)?.isPublic === true;
    if (isPublic) {
      expect(report.loadShift, `décalage au chargement : ${where}`).toBe(0);
    } else {
      expect(report.loadShift, `décalage au chargement : ${where}`).toBeLessThanOrEqual(
        GOOD_LAYOUT_SHIFT,
      );
    }
  }
}

test.describe("tous les écrans, dans les deux thèmes", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  for (const theme of THEMES) {
    test(`écrans publics, thème ${theme.name}`, async ({ page }, testInfo) => {
      // Cinq écrans, chacun chargé, analysé (axe) puis observé : 20 à 25 s en CI, le délai par
      // défaut de 30 s ne laissait aucune marge (échec du 03/11/2026 à 31,8 s)
      test.setTimeout(120_000);
      await watchLoadShifts(page);
      await page.goto("/");
      await setTheme(page, theme);
      await checkScreens(
        page,
        testInfo,
        [
          { name: "accueil", path: "/", isPublic: true },
          { name: "découvrir", path: "/discover", isPublic: true },
          { name: "connexion", path: "/login", isPublic: true },
          { name: "design", path: "/design", isPublic: true },
          { name: "à propos", path: "/about", isPublic: true },
        ],
        theme,
      );
    });

    test(`écrans d'un client, thème ${theme.name}`, async ({ page }, testInfo) => {
      test.setTimeout(180_000);
      await signInAsNewClient(page, `ecrans-${theme.value}`);
      await page.goto("/portfolios");
      await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
      const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
      await opening.getByLabel("Nom").fill("Écrans");
      await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
      await opening.getByRole("button", { name: "Ouvrir" }).click();
      await expect(page.getByRole("heading", { level: 1, name: "Écrans" })).toBeVisible();
      const portfolioPath = new URL(page.url()).pathname;
      // Un ordre exécuté ou en attente selon l'heure : les écrans ont des données dans les deux cas
      await marketOrder(page, "Acheter", "EURUSD", "1000");
      await marketOrder(page, "Acheter", "KO", "5");
      await setTheme(page, theme);
      await watchLoadShifts(page);
      await checkScreens(
        page,
        testInfo,
        [
          { name: "tableau de bord", path: "/dashboard" },
          { name: "marchés", path: "/markets" },
          { name: "fiche d'un actif", path: "/markets/KO" },
          { name: "trader", path: "/trade?symbol=KO" },
          { name: "portefeuilles", path: "/portfolios" },
          { name: "portefeuille", path: portfolioPath },
          { name: "historique", path: "/transactions" },
          { name: "stratégies", path: "/strategies" },
          { name: "profil", path: "/profile" },
          { name: "mes analyses", path: "/my-analyses" },
          { name: "agent de trading", path: "/ai-agent" },
          { name: "académie", path: "/academy" },
          // Une leçon et ses deux sortes de dessins : diagramme de gain et courbes (ADR-023 D4)
          { name: "leçon d'options", path: "/academy/lessons/strategies-d-options" },
          { name: "leçon des moyennes mobiles", path: "/academy/lessons/moyennes-mobiles" },
          { name: "ma progression", path: "/academy/progress" },
          { name: "évaluation finale", path: "/academy/evaluations/debutant" },
          { name: "stratégies avancées", path: "/academy/advanced-strategies" },
          { name: "couverture", path: "/academy/advanced-strategies?onglet=couverture" },
          { name: "trading de paires", path: "/academy/advanced-strategies?onglet=paires" },
          { name: "scénarios de marché", path: "/academy/scenarios" },
          { name: "débriefing d'un scénario", path: `/academy/scenarios/runs/${INTERFACE_RUN_ID}` },
          { name: "arène", path: "/arena" },
          { name: "défis et badges", path: "/arena?onglet=defis" },
        ],
        theme,
      );
    });

    test(`écrans d'administration, thème ${theme.name} @admin`, async ({ page }, testInfo) => {
      test.setTimeout(120_000);
      await signIn(page, "admin@floorlight.test");
      await setTheme(page, theme);
      await watchLoadShifts(page);
      await checkScreens(
        page,
        testInfo,
        [
          { name: "utilisateurs", path: "/admin/users" },
          { name: "données de marché", path: "/admin/market-data" },
          { name: "paramètres de simulation", path: "/admin/simulation-settings" },
          // Chaque onglet, dans les deux thèmes (refonte 2, ADR-022 D11)
          { name: "modèles de prix", path: "/admin/simulation-settings?onglet=modeles" },
          { name: "courbes des taux", path: "/admin/simulation-settings?onglet=courbes" },
          { name: "coûts d'exécution", path: "/admin/simulation-settings?onglet=execution" },
          { name: "historique des réglages", path: "/admin/simulation-settings?onglet=historique" },
          { name: "scénarios de marché (administration)", path: "/admin/market-scenarios" },
          { name: "statistiques", path: "/admin/statistics" },
          { name: "statistiques de l'Arène", path: "/admin/statistics?onglet=arene" },
          { name: "contenus pédagogiques", path: "/admin/learning-content" },
          { name: "modèles d'IA", path: "/admin/ai-models" },
          { name: "données des modèles d'IA", path: "/admin/ai-data" },
          { name: "suivi des apprenants", path: "/academy/learners" },
          { name: "supervision", path: "/admin/supervision" },
          { name: "journal d'audit", path: "/admin/audit-log" },
        ],
        theme,
      );
    });
  }
});
