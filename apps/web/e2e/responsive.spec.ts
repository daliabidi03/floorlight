import { expect, test } from "@playwright/test";

import type { Page } from "@playwright/test";

import { settleCounters } from "./accessibility";

/** Durée pendant laquelle le chargement est observé, image par image. */
const LOADING_WATCH_MS = 1500;

/**
 * Le plus grand débordement horizontal relevé à chaque image pendant `ms` : un squelette ou un
 * compteur qui déborde un instant pendant le chargement est vu, pas seulement l'écran final.
 */
async function largestOverflowDuring(page: Page, ms: number): Promise<number> {
  return page.evaluate(
    (duration) =>
      new Promise<number>((resolve) => {
        let largest = 0;
        const end = performance.now() + duration;
        const sample = () => {
          largest = Math.max(
            largest,
            document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          if (performance.now() < end) {
            requestAnimationFrame(sample);
          } else {
            resolve(largest);
          }
        };
        requestAnimationFrame(sample);
      }),
    ms,
  );
}

import { INTERFACE_PORTFOLIO_ID } from "./interface-portfolios";
import { INTERFACE_STRUCTURE_ONLY, isAgainstRunningStack, openAdminSession } from "./session";

const PUBLIC_PAGES = new Set(["/", "/login", "/register", "/design", "/about"]);

// NFR-03 : bureau prioritaire (≥ 1280 px), tablette correcte, mobile en consultation.
const VIEWPORTS = [
  { name: "bureau", width: 1280, height: 800 },
  { name: "tablette", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
  { name: "petit mobile", width: 320, height: 640 },
];

const PAGES = [
  "/",
  "/login",
  "/register",
  "/dashboard",
  "/markets",
  "/markets/KO",
  "/trade",
  "/portfolios",
  `/portfolios/${INTERFACE_PORTFOLIO_ID}`,
  "/profile",
  "/admin/users",
  "/admin/audit-log",
  "/admin/supervision",
  // L'onglet le plus large : le tableau des modèles de prix (onglets dans l'adresse, ADR-022 D11)
  "/admin/simulation-settings?onglet=modeles",
  "/admin/market-data",
  "/design",
  "/about",
];

/**
 * Tableaux chargés après le titre, attendus avant de mesurer : un contenu arrivé après coup peut
 * élargir la page (constaté : textes pour lecteurs d'écran du tableau macroéconomique).
 */
const TABLES_LOADED_AFTER_TITLE: Record<string, string> = {
  "/markets": "Derniers chiffres macroéconomiques par zone",
  "/admin/simulation-settings?onglet=modeles": "Paramètres des modèles de prix : Actions",
  "/admin/market-data": "Instruments du catalogue",
  [`/portfolios/${INTERFACE_PORTFOLIO_ID}`]: "Journal des mouvements de liquidités",
  "/trade": "Ordres du portefeuille",
};

for (const viewport of VIEWPORTS) {
  test.describe(`affichage ${viewport.name} (${viewport.width} px)`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    for (const path of PAGES) {
      test(`${path} se lit sans défilement horizontal`, async ({ page }) => {
        test.skip(isAgainstRunningStack && !PUBLIC_PAGES.has(path), INTERFACE_STRUCTURE_ONLY);
        if (!PUBLIC_PAGES.has(path)) {
          await openAdminSession(page);
        }
        await page.goto(path);
        expect(await largestOverflowDuring(page, LOADING_WATCH_MS), "pendant le chargement").toBe(
          0,
        );
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        const loadedTable = TABLES_LOADED_AFTER_TITLE[path];
        if (loadedTable !== undefined) {
          await expect(page.getByRole("table", { name: loadedTable })).toBeVisible();
        }
        if (path === "/dashboard") {
          // L'en-tête arrive après le titre ; sa valeur défile depuis zéro : on mesure à la fin
          await expect(page.getByRole("region", { name: "Portefeuille Croissance" })).toBeVisible();
          await settleCounters(page);
        }

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }
  });
}

test("sur tablette, la barre latérale est repliée en icônes et reste utilisable", async ({
  page,
}) => {
  test.skip(isAgainstRunningStack, INTERFACE_STRUCTURE_ONLY);
  await page.setViewportSize({ width: 768, height: 1024 });
  await openAdminSession(page);
  await page.goto("/dashboard");

  const sidebar = page.getByRole("navigation", { name: "Navigation principale" });
  expect((await sidebar.boundingBox())?.width).toBe(72);
  await sidebar.getByRole("link", { name: "Portefeuilles" }).click();
  await expect(page).toHaveURL(/\/portfolios$/);
});
