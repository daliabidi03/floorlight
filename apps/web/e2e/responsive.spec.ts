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

import { INTERFACE_COMPETITION_ID } from "./interface-arena";
import { INTERFACE_PORTFOLIO_ID } from "./interface-portfolios";
import {
  INTERFACE_MARKETS,
  INTERFACE_STRUCTURE_ONLY,
  isAgainstRunningStack,
  openAdminSession,
  revealDeferredSections,
  signIn,
} from "./session";

const PUBLIC_PAGES = new Set([
  "/",
  "/login",
  "/register",
  "/design",
  "/about",
  "/sources",
  "/learn",
]);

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
  // La vue d'avant le Command Center, derrière « Vue détaillée » (EXT-243, ADR-110 B1)
  "/dashboard?vue=detail",
  "/markets",
  "/markets#actualites",
  "/markets#economie",
  "/markets/KO",
  "/trade",
  "/portfolios",
  `/portfolios/${INTERFACE_PORTFOLIO_ID}`,
  "/profile",
  "/academy",
  // Le schéma le plus large : le diagramme de gain d'une stratégie d'options (ADR-023 D4)
  "/academy/lessons/strategies-d-options",
  "/academy/progress",
  "/academy/advanced-strategies",
  "/academy/advanced-strategies?onglet=couverture",
  "/academy/advanced-strategies?onglet=paires",
  "/academy/scenarios",
  "/arena",
  "/arena?onglet=defis",
  `/arena/competitions/${INTERFACE_COMPETITION_ID}`,
  "/admin/users",
  "/admin/audit-log",
  "/admin/supervision",
  // L'onglet le plus large : le tableau des modèles de prix (onglets dans l'adresse, ADR-022 D11)
  "/admin/simulation-settings?onglet=modeles",
  "/admin/market-data",
  "/admin/market-scenarios",
  "/admin/ai-models",
  // Le tableau le plus large de l'IA : versions des modèles et leur comparaison (ADM-07), dans son
  // onglet depuis EXT-243 (A.2 n° 9)
  "/admin/ai-models?onglet=versions&instrument=KO",
  "/design",
  "/about",
  // Site public (ADR-029) : la page des sources et celle d'Apprendre
  "/sources",
  "/learn",
];

/**
 * Tableaux chargés après le titre, attendus avant de mesurer : un contenu arrivé après coup peut
 * élargir la page (constaté : textes pour lecteurs d'écran du tableau macroéconomique).
 */
const TABLES_LOADED_AFTER_TITLE: Record<string, string> = {
  "/markets#economie": "Derniers chiffres macroéconomiques par zone",
  "/admin/simulation-settings?onglet=modeles": "Paramètres des modèles de prix : Actions",
  "/admin/market-data": "Instruments du catalogue",
  "/admin/market-scenarios": "Scénarios de marché",
  "/admin/ai-models?onglet=versions&instrument=KO": "Versions des modèles de KO",
  "/academy/scenarios": "Mes parties",
  [`/arena/competitions/${INTERFACE_COMPETITION_ID}`]: "Classement",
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
        // L'écran d'erreur a lui aussi un titre : il ne doit jamais passer pour l'écran demandé
        await expect(page.getByRole("heading", { level: 1, name: "Erreur" })).toHaveCount(0);
        const loadedTable = TABLES_LOADED_AFTER_TITLE[path];
        if (loadedTable !== undefined) {
          // Au téléphone, certaines listes deviennent des cartes du même nom (EXT-244)
          const cards = page.getByRole("list", { name: loadedTable, exact: true });
          await expect(
            page.getByRole("table", { name: loadedTable }).or(cards).first(),
          ).toBeVisible();
        }
        if (path === "/dashboard") {
          // Le Command Center (EXT-243) : mesuré une fois ses zones arrivées
          await expect(page.getByRole("region", { name: "Les marchés aujourd'hui" })).toBeVisible();
          await expect(
            page.getByRole("region", { name: /^(Radar|Votre prochaine étape)$/ }),
          ).toBeVisible();
        }
        if (path === "/dashboard?vue=detail") {
          // Tout le tableau de bord est mesuré : les blocs lus à l'approche aussi (ADR-094). L'en-tête
          // arrive après le titre ; sa valeur défile depuis zéro : on mesure à la fin
          await revealDeferredSections(page);
          await expect(page.getByRole("region", { name: /Valeur du portefeuille/ })).toBeVisible();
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

test("avec moins d'animations, le bandeau des cotations à l'arrêt ne fait pas défiler la page de côté", async ({
  page,
}) => {
  // Les cotations du bandeau viennent du vrai fil des prix : plateforme démarrée seulement
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");
  // Défaut trouvé le 03/11/2026 : bandeau immobile, ses textes pour lecteurs d'écran (position
  // absolue) se plaçaient par rapport à la page, à 15 000 px ; la page défilait de côté
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page, "trader@floorlight.test");
  await page.goto("/dashboard");
  const ticker = page.getByRole("region", { name: "Bandeau des cotations" });
  await expect(ticker.getByRole("link").first()).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("Marchés, sur la plateforme réelle : la veille des hausses et baisses tient dans 390 px", async ({
  page,
}) => {
  test.skip(!isAgainstRunningStack, "Les vrais noms des hausses et baisses du jour.");
  // Défaut trouvé le 23/11/2026 (EXT-236-R2) : un nom en tête des hausses (« Dell Technologies »)
  // élargissait la grille de la veille (piste implicite « auto ») de 11 px ; les réponses simulées
  // de l'interface, aux noms courts, ne le montraient pas
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "trader@floorlight.test");
  await page.goto("/markets");
  const gainers = page.getByRole("region", { name: "Plus fortes hausses" });
  await gainers.scrollIntoViewIfNeeded();
  await expect(gainers.getByRole("listitem").first()).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("le journal d'audit, avec une cible à identifiant raccourci, tient dans 390 et 320 px", async ({
  page,
}) => {
  test.skip(isAgainstRunningStack, INTERFACE_STRUCTURE_ONLY);
  // Défaut trouvé le 28/11/2026 (audit du site, EXT-242) : le texte pour lecteurs d'écran de
  // « Copier » (position absolue) se plaçait par rapport à la page, pas à la zone qui défile du
  // tableau ; la page défilait de côté de 103 px à 390 px. Le journal simulé était vide : pas vu
  await openAdminSession(page);
  await page.route("**/api/v1/admin/audit-logs?**", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: 79935,
            occurredAt: "2026-11-28T16:04:00Z",
            actorId: "aaaaaaaa-1111-1111-1111-000000000001",
            actorDisplayName: "Admin (démo)",
            actorRoles: ["ADMIN"],
            action: "PORTFOLIO_CREATED",
            actionLabel: "Portefeuille créé",
            targetType: "PORTFOLIO",
            targetId: "3f2b9c1e-7d4a-4e8b-9a6c-5d1e2f3a4b5c",
            targetDisplayName: null,
            details: {},
            correlationId: null,
            previousHash: "0".repeat(64),
            hash: "1".repeat(64),
          },
        ],
        page: 0,
        size: 50,
        totalCount: 1,
      },
    }),
  );
  await page.route("**/api/v1/admin/audit-logs/actions", (route) =>
    route.fulfill({ json: [{ code: "PORTFOLIO_CREATED", label: "Portefeuille créé" }] }),
  );
  await page.goto("/admin/audit-log");
  const journal = page.getByRole("table", { name: "Journal d'audit" });
  await expect(journal.getByRole("button", { name: /Copier l'identifiant complet/ })).toBeVisible();

  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      )
      .toBe(0);
  }
});

test("sur tablette, la barre latérale est repliée en icônes et reste utilisable", async ({
  page,
}) => {
  test.skip(isAgainstRunningStack, INTERFACE_STRUCTURE_ONLY);
  await page.setViewportSize({ width: 768, height: 1024 });
  await openAdminSession(page);
  await page.goto("/dashboard");

  const sidebar = page.getByRole("navigation", { name: "Navigation principale" });
  expect((await sidebar.boundingBox())?.width).toBe(64);
  await sidebar.getByRole("link", { name: "Portefeuilles" }).click();
  await expect(page).toHaveURL(/\/portfolios$/);
});

// Chaque palier de largeur où la barre du haut a manqué de place (refonte 2, étape 2f)
const TOP_BAR_WIDTHS = [320, 360, 390, 640, 768, 1024, 1280];

/** Le cas le plus large de l'horloge : Réel différé, et 30 places comme la plateforme réelle. */
async function mockWidestSessionClock(page: Page): Promise<void> {
  await page.route("**/api/v1/market/status", (route) =>
    route.fulfill({
      json: {
        mode: "REAL_DELAYED",
        source: "REAL_DELAYED",
        isFeedRunning: true,
        isSessionScheduleEnforced: true,
        tickIntervalMs: 1000,
        heartbeatAt: new Date().toISOString(),
        replay: null,
        realDelayed: null,
      },
    }),
  );
  const market = INTERFACE_MARKETS[0];
  await page.route("**/api/v1/market/markets", (route) =>
    route.fulfill({
      json: Array.from({ length: 30 }, (_, index) => ({
        ...market,
        code: `PLACE_${String(index)}`,
      })),
    }),
  );
}

test("la barre du haut tient sans chevauchement, du petit mobile au bureau", async ({ page }) => {
  // Sur la plateforme réelle, ses vraies données ; sinon, le cas le plus large
  await openAdminSession(page);
  if (!isAgainstRunningStack) {
    await mockWidestSessionClock(page);
  }
  for (const width of TOP_BAR_WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/dashboard");
    const clock = page.getByRole("group", { name: "Horloge de séance" });
    await expect(clock.getByRole("button", { name: /marchés ouverts|marchés :/ })).toBeVisible();
    // Depuis EXT-236-R2 (image 5), l'horloge est dans la zone de droite, avec les actions : chaque
    // élément visible de la barre, de gauche à droite (logo ou emplacement, recherche, pastille de
    // séance, provenance, actions, compte), commence après la fin du précédent et reste dans l'écran
    const overlaps = await clock.evaluate((group) => {
      const header = group.closest("header");
      if (header === null) {
        return ["barre du haut absente"];
      }
      const zones = [...header.children];
      const items = zones.flatMap((zone, index) => {
        if (index === 0) {
          return [...zone.children];
        }
        if (index < zones.length - 1) {
          return [zone];
        }
        // La zone de droite est faite de groupes (séance, actions, soi) : leurs éléments, un par un
        return [...zone.querySelectorAll(":scope > * > *")];
      });
      const boxes = items
        .map((item) => item.getBoundingClientRect())
        .filter((box) => box.width > 0 && box.height > 0);
      const problems: string[] = [];
      for (let index = 1; index < boxes.length; index += 1) {
        const previous = boxes[index - 1];
        const current = boxes[index];
        if (
          previous !== undefined &&
          current !== undefined &&
          current.left < previous.right - 0.5
        ) {
          problems.push(`élément ${String(index)} sur le précédent`);
        }
      }
      const last = boxes.at(-1);
      if (last !== undefined && last.right > window.innerWidth + 0.5) {
        problems.push("dernier élément hors de l'écran");
      }
      return problems;
    });
    expect(overlaps, `${String(width)} px`).toEqual([]);
  }
});

test("l'emplacement de la barre du haut se lit en entier sur un écran de bureau (V-15, EXT-241)", async ({
  page,
}) => {
  await openAdminSession(page);
  if (!isAgainstRunningStack) {
    await mockWidestSessionClock(page);
  }
  // Le tableau de bord, et l'emplacement le plus long de l'application
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/dashboard", "/admin/simulation-settings"]) {
      await page.goto(path);
      const location = page.getByRole("navigation", { name: "Emplacement" });
      await expect(location.locator('[aria-current="page"]')).toBeVisible();
      await expect(page.getByRole("group", { name: "Horloge de séance" })).toBeVisible();
      // Un texte coupé par des points de suspension est plus large que sa boîte
      const cut = await location.evaluate((nav) =>
        [...nav.querySelectorAll("li")]
          .filter((item) => item.getBoundingClientRect().width > 0)
          .filter((item) => item.scrollWidth > item.clientWidth + 1)
          .map((item) => item.textContent),
      );
      expect(cut, `${path} à ${String(width)} px`).toEqual([]);
      // La recherche garde son mot entier
      const search = page.getByRole("button", { name: "Rechercher dans Floorlight" });
      const word = search.getByText("Rechercher", { exact: true });
      expect(await word.evaluate((span) => span.scrollWidth <= span.clientWidth + 1)).toBe(true);
    }
  }
});

test("les dates de la courbe de valeur ne se chevauchent pas, du téléphone au bureau", async ({
  page,
}) => {
  // Défaut du 18/11/2026 : la date de fin était décalée deux fois vers la gauche (96 px de trop) et
  // couvrait celle du début sur un téléphone
  test.skip(isAgainstRunningStack, INTERFACE_STRUCTURE_ONLY);
  await openAdminSession(page);
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    // La courbe est dans la vue détaillée, derrière le Command Center (EXT-243, ADR-110 B1)
    await page.goto("/dashboard?vue=detail");
    await revealDeferredSections(page);
    // Depuis le début : la période que l'API simulée connaît (deux jours)
    await page
      .getByRole("region", { name: /Valeur du portefeuille/ })
      .getByRole("button", { name: "Tout, depuis l'ouverture" })
      .click();
    const curve = page.getByRole("group", { name: /^Valeur, .* : de / });
    const dates = curve
      .locator('span[aria-hidden="true"]')
      .filter({ hasText: /^\d{2}\/\d{2}\/\d{4}$/ });
    await expect(dates).toHaveCount(2);
    const [start, end] = await dates.evaluateAll((spans) =>
      spans.map((span) => span.getBoundingClientRect()),
    );
    const plotRight = await curve.evaluate(
      (group) => group.querySelector("svg")?.getBoundingClientRect().right ?? 0,
    );
    expect(start, `${String(width)} px`).toBeDefined();
    expect(end, `${String(width)} px`).toBeDefined();
    // La date de fin finit au bout de la courbe, la date de début finit avant qu'elle commence
    expect(Math.abs((end?.right ?? 0) - plotRight), `${String(width)} px`).toBeLessThanOrEqual(1);
    expect(start?.right ?? 0, `${String(width)} px`).toBeLessThan(end?.left ?? 0);
  }
});

test("sur tablette, « Acheter » se voit sans défiler, collé en bas de l'écran (lot 9)", async ({
  page,
}) => {
  test.skip(isAgainstRunningStack, INTERFACE_STRUCTURE_ONLY);
  await page.setViewportSize({ width: 768, height: 1024 });
  await openAdminSession(page);
  await page.goto("/trade?symbol=KO");

  await expect(page.getByRole("button", { name: /^Acheter/ })).toBeInViewport();
});
