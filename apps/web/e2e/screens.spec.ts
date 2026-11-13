import { writeFile } from "node:fs/promises";

import { expect, type Page, test, type TestInfo } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { adminScreens, type AuditedScreen, clientScreens, PUBLIC_SCREENS } from "./audited-screens";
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
/** Un seul thème par espace (EXT-88) : clair pour les pages publiques, sombre pour l'application. */
const THEME = { name: "thème de l'espace" } as const;
type Theme = typeof THEME;

/** Seuil « bon » du décalage cumulé de mise en page (Core Web Vitals). */
const GOOD_LAYOUT_SHIFT = 0.1;
/** Durée d'observation des animations en direct. */
const LIVE_WATCH_MS = 1500;
/** Arrêts de tabulation lus sur chaque écran : l'en-tête, la navigation, le début du contenu. */
const KEYBOARD_STOPS = 15;
/** Chaque écran est chargé, analysé, observé, puis chacun de ses onglets est analysé. */
const PUBLIC_SCREENS_TIMEOUT_MS = 4 * 60_000;
const SIGNED_IN_SCREENS_TIMEOUT_MS = 8 * 60_000;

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

/** Le premier lien de cette liste vers une fiche : l'adresse vient des données de la plateforme. */
async function firstLink(page: Page, listPath: string, prefix: string): Promise<string> {
  await page.goto(listPath);
  const link = page.locator(`main a[href^="${prefix}"]`).first();
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  expect(href).not.toBeNull();
  return href ?? listPath;
}

interface FocusStop {
  name: string;
  isMarked: boolean;
  isCovered: boolean;
}

function readFocusStop(): FocusStop | null {
  const element = document.activeElement;
  if (!(element instanceof HTMLElement) || element === document.body) {
    return null;
  }
  const style = getComputedStyle(element);
  const hasOutline = style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0;
  const box = element.getBoundingClientRect();
  const onTop = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  return {
    name: `${element.tagName} ${element.getAttribute("aria-label") ?? element.innerText.slice(0, 40)}`,
    isMarked: hasOutline || style.boxShadow !== "none",
    isCovered: onTop !== null && !element.contains(onTop) && !onTop.contains(element),
  };
}

/** Le clavier parcourt l'écran : chaque arrêt porte une marque, rien ne le cache (WCAG 2.4.7, 2.4.11). */
async function checkKeyboard(page: Page, screen: AuditedScreen, theme: Theme) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    document.body.focus();
  });
  const faults: string[] = [];
  for (let stop = 0; stop < KEYBOARD_STOPS; stop += 1) {
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(readFocusStop);
    if (focus === null) {
      break;
    }
    if (!focus.isMarked) {
      faults.push(`sans marque : ${focus.name}`);
    }
    if (focus.isCovered) {
      faults.push(`caché : ${focus.name}`);
    }
  }
  expect(faults, `clavier : ${screen.name} (${theme.name})`).toEqual([]);
}

/** Chaque onglet de l'écran ouvert : ce qu'il cache n'existe pas dans la page tant qu'on ne l'ouvre pas. */
async function checkTabs(page: Page, screen: AuditedScreen, theme: Theme) {
  const tabs = page.getByRole("main").getByRole("tab");
  const labels = await tabs.allInnerTexts();
  for (const label of labels) {
    const tab = tabs.getByText(label, { exact: true });
    // Des onglets imbriqués disparaissent avec l'onglet parent quand un autre s'ouvre
    const isGone = (await tab.count()) === 0;
    if (isGone || (await tab.getAttribute("aria-selected")) === "true") {
      continue;
    }
    await tab.click();
    await page.waitForLoadState("networkidle");
    const results = await analyzeAccessibility(page);
    expect(results.violations, `${screen.name}, onglet ${label} (${theme.name})`).toEqual([]);
  }
}

/** Un fondu d'apparition dure moins de 5 s ; au-delà, c'est une animation d'ambiance. */
const SHORT_ANIMATION_MS = 5_000;
/** L'état stable se constate sur une seconde : cinq relevés de suite, à 250 ms d'écart. */
const STABLE_CHECKS = 5;
const STABLE_CHECK_MS = 250;
const SETTLE_TIMEOUT_MS = 15_000;

/** Aucune animation courte ni aucun fondu de Motion en cours, à cet instant. */
function isSettled(maxRevealMs: number): boolean {
  const animations = document
    .getAnimations()
    .every(
      (animation) =>
        animation.playState !== "running" ||
        Number(animation.effect?.getComputedTiming().endTime ?? 0) > maxRevealMs ||
        (animation instanceof CSSAnimation && animation.animationName.startsWith("flash-")),
    );
  // Un fondu de Motion écrit l'opacité dans le style, image par image
  const fades = [...document.querySelectorAll<HTMLElement>("[style*='opacity']")].every(
    (element) => {
      const opacity = Number(element.style.opacity);
      return element.style.opacity === "" || opacity === 0 || opacity === 1;
    },
  );
  return animations && fades;
}

/**
 * Attend la fin des animations courtes (un fondu d'apparition, 5 s au plus) : le contraste se
 * mesure sur l'état stable, pas sur une opacité intermédiaire. Les animations d'ambiance (squelettes,
 * bandeaux qui défilent, sans fin ou très longues) et l'éclair d'un cours qui change (`flash-up`,
 * `flash-down`, relancé à chaque cotation en direct) ne comptent pas.
 */
async function settleAnimations(page: Page) {
  let stable = 0;
  const deadline = Date.now() + SETTLE_TIMEOUT_MS;
  while (stable < STABLE_CHECKS) {
    if (Date.now() > deadline) {
      throw new Error("Les animations courtes ne se sont pas arrêtées en 15 s");
    }
    stable = (await page.evaluate(isSettled, SHORT_ANIMATION_MS)) ? stable + 1 : 0;
    await page.waitForTimeout(STABLE_CHECK_MS);
  }
}

async function checkScreens(
  page: Page,
  testInfo: TestInfo,
  screens: AuditedScreen[],
  theme: Theme,
) {
  const reports: ScreenReport[] = [];
  for (const screen of screens) {
    await page.goto(screen.path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    // EXT-62 : chaque page dit à quoi elle sert, visible sous son titre
    await expect(page.getByText("À quoi sert cette page :").first(), screen.name).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    const shiftAtLoad = await loadShift(page);
    await settleAnimations(page);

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
    await checkKeyboard(page, screen, theme);
    await checkTabs(page, screen, theme);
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

test.describe("tous les écrans, dans le thème de leur espace", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test(`écrans publics`, async ({ page }, testInfo) => {
    test.setTimeout(PUBLIC_SCREENS_TIMEOUT_MS);
    await watchLoadShifts(page);
    await page.goto("/");
    await checkScreens(page, testInfo, PUBLIC_SCREENS, THEME);
  });

  test(`écrans d'un client`, async ({ page }, testInfo) => {
    test.setTimeout(SIGNED_IN_SCREENS_TIMEOUT_MS);
    await signInAsNewClient(page, "ecrans");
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
    // Une vraie partie du premier niveau de la Salle des jeux (EXT-40)
    await page.goto("/game-room");
    await page.getByRole("button", { name: "Jouer le niveau 1 : Le marché tranquille" }).click();
    await page.waitForURL(/\/game-room\/runs\//);
    const gameRunPath = new URL(page.url()).pathname;
    await watchLoadShifts(page);
    const screens = clientScreens({
      portfolioPath,
      scenarioRunPath: `/academy/scenarios/runs/${INTERFACE_RUN_ID}`,
      gameRunPath,
    });
    await checkScreens(page, testInfo, screens, THEME);
  });

  test(`écrans d'administration @admin`, async ({ page }, testInfo) => {
    test.setTimeout(SIGNED_IN_SCREENS_TIMEOUT_MS);
    await signIn(page, "admin@floorlight.test");
    const learnerPath = await firstLink(page, "/academy/learners", "/academy/learners/");
    const competitionPath = await firstLink(page, "/arena", "/arena/competitions/");
    await watchLoadShifts(page);
    await checkScreens(page, testInfo, adminScreens({ learnerPath, competitionPath }), THEME);
  });
});
