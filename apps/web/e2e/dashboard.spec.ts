import { expect, type Locator, type Page, type Response, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { marketOrder } from "./orders";
import {
  ADMIN_ACCOUNT,
  collectConsoleProblems,
  isAgainstRunningStack,
  revealDeferredSections,
  signIn,
  signInAsNewClient,
} from "./session";

const PLANET = "Où les marchés sont-ils ouverts en ce moment ?";
const MARKETS = "Que se passe-t-il sur les marchés ?";
const PERFORMANCE = "Mon portefeuille fait-il mieux que son indice ?";
const ALLOCATION = "Où est placé mon argent ?";
const RISK = "Quel risque est-ce que je prends ?";
const POSITIONS = "Que valent mes positions en ce moment ?";
const ALERTS = "Une limite de risque est-elle dépassée ?";
const POSITION_NEWS = "Que dit l'actualité de mes positions ?";
const TRANSACTIONS = "Qu'ai-je fait dernièrement ?";
const WATCHLIST = "Comment vont les instruments que je suis ?";
const HEATMAP = "Qu'est-ce qui monte et qui baisse aujourd'hui ?";
const CALENDAR = "Quelles publications arrivent ?";
// La planète en tête (EXT-11), la liste de suivi, puis le portefeuille ; la carte de chaleur et
// le calendrier (EXT-42) avant les marchés en direct, qui ferment la page
const TRADER_DEFAULT = [
  PLANET,
  WATCHLIST,
  POSITIONS,
  ALLOCATION,
  RISK,
  PERFORMANCE,
  ALERTS,
  POSITION_NEWS,
  TRANSACTIONS,
  HEATMAP,
  CALENDAR,
  MARKETS,
];

/** Codes des widgets de la disposition par défaut d'un trader, dans l'ordre de TRADER_DEFAULT. */
const TRADER_DEFAULT_CODES = [
  "MARKETS_PLANET",
  "WATCHLIST",
  "POSITIONS",
  "ALLOCATION",
  "RISK_SUMMARY",
  "PERFORMANCE",
  "RISK_ALERTS",
  "POSITION_NEWS",
  "RECENT_TRANSACTIONS",
  "MARKET_HEATMAP",
  "ECONOMIC_CALENDAR",
  "NEWS",
];
/** Deux boîtes égales à cet écart près (en pixels) : le widget ne bouge plus. */
const LAYOUT_TOLERANCE_PX = 1;
/** Intervalle entre deux mesures de la position d'un widget. */
const LAYOUT_CHECK_INTERVAL_MS = 250;
/** Pas de souris pendant le glisser : le navigateur reçoit des « dragover » successifs. */
const DRAG_STEPS = 12;

async function expectNoAccessibilityViolation(page: Page) {
  const results = await analyzeAccessibility(page);
  expect(results.violations).toEqual([]);
}

/** Le titre de chaque widget (son premier titre de niveau 2), dans l'ordre affiché. */
async function widgetTitles(page: Page): Promise<string[]> {
  return page
    .getByRole("list", { name: "Widgets du tableau de bord" })
    .locator("> li")
    .evaluateAll((items) =>
      items.map((item) => item.querySelector("h2")?.textContent.trim() ?? ""),
    );
}

/** Enregistrer une disposition (PUT) ou revenir à celle du rôle (DELETE). */
const SAVING_METHODS = ["PUT", "DELETE"];

/**
 * La réponse du serveur qui enregistre exactement cette disposition. À créer avant le geste : on
 * recharge ensuite la page sans risquer d'interrompre un enregistrement encore en route.
 */
function layoutSaved(page: Page, codes: string[]): Promise<Response> {
  return page.waitForResponse(async (response) => {
    if (
      !response.url().endsWith("/api/v1/me/dashboard") ||
      !SAVING_METHODS.includes(response.request().method()) ||
      !response.ok()
    ) {
      return false;
    }
    const saved = (await response.json()) as { widgets: { code: string }[] };
    return saved.widgets.map((widget) => widget.code).join() === codes.join();
  });
}

/** La boîte d'un widget une fois qu'il ne bouge plus (ses données et sa carte sont arrivées). */
async function stableBox(
  frame: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  let previous = await frame.boundingBox();
  await expect
    .poll(
      async () => {
        const current = await frame.boundingBox();
        const isStill =
          previous !== null &&
          current !== null &&
          Math.abs(current.y - previous.y) <= LAYOUT_TOLERANCE_PX &&
          Math.abs(current.height - previous.height) <= LAYOUT_TOLERANCE_PX;
        previous = current;
        return isStill;
      },
      { intervals: [LAYOUT_CHECK_INTERVAL_MS] },
    )
    .toBe(true);
  if (previous === null) {
    throw new Error("Widget absent de l'écran");
  }
  return previous;
}

async function openPortfolio(page: Page, name: string) {
  await page.goto("/portfolios");
  await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
  const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
  await opening.getByLabel("Nom").fill(name);
  await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
  await opening.getByRole("button", { name: "Ouvrir" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

/**
 * Tableau de bord vitrine sur la plateforme réelle (UI-02, ADR-013 D6) : un trader part de la
 * disposition de son rôle (planète en tête), la change au clavier et à la souris, la retrouve après
 * rechargement, puis revient au défaut ; l'en-tête montre la valeur de son portefeuille, tirée de
 * l'API ; l'administrateur a une autre disposition par défaut.
 */
test.describe("tableau de bord sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un trader personnalise son tableau de bord, gardé après rechargement", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "tableau");
    await openPortfolio(page, "Tableau");

    // Disposition par défaut du rôle trader
    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Tableau de bord" })
      .click();
    // Le Command Center ouvre le tableau de bord (EXT-243) ; la vue d'avant est à un lien. La
    // grille personnalisable y est l'onglet « Mes widgets » (EXT-89, ADR-065 D3)
    await page.getByRole("link", { name: "Vue détaillée" }).click();
    await page.getByRole("tab", { name: "Mes widgets" }).click();
    await expect.poll(() => widgetTitles(page)).toEqual(TRADER_DEFAULT);

    // Au clavier : retirer les actualités des positions, monter les alertes au-dessus de la
    // performance, puis les marchés en direct au-dessus du calendrier. Chaque geste est
    // enregistré ; on attend le dernier.
    const customized = [
      PLANET,
      WATCHLIST,
      POSITIONS,
      ALLOCATION,
      RISK,
      ALERTS,
      PERFORMANCE,
      TRANSACTIONS,
      HEATMAP,
      MARKETS,
      CALENDAR,
    ];
    const saved = layoutSaved(page, [
      "MARKETS_PLANET",
      "WATCHLIST",
      "POSITIONS",
      "ALLOCATION",
      "RISK_SUMMARY",
      "RISK_ALERTS",
      "PERFORMANCE",
      "RECENT_TRANSACTIONS",
      "MARKET_HEATMAP",
      "NEWS",
      "ECONOMIC_CALENDAR",
    ]);
    await page.getByRole("button", { name: "Personnaliser" }).click();
    await page.getByRole("button", { name: "Retirer « Actualités de mes positions »" }).click();
    await page.getByRole("button", { name: "Monter « Alertes de risque »" }).click();
    await page.getByRole("button", { name: "Monter « Marchés en direct »" }).click();
    await expect.poll(() => widgetTitles(page)).toEqual(customized);
    await saved;
    await expectNoAccessibilityViolation(page);
    await page.screenshot({
      path: testInfo.outputPath("tableau-personnalise.png"),
      fullPage: true,
    });

    // Gardé par le serveur : la même disposition après rechargement
    await page.reload();
    await expect.poll(() => widgetTitles(page)).toEqual(customized);
    const restored = layoutSaved(page, TRADER_DEFAULT_CODES);
    await page.getByRole("button", { name: "Personnaliser" }).click();
    await page.getByRole("button", { name: "Revenir à la disposition par défaut" }).click();
    await expect.poll(() => widgetTitles(page)).toEqual(TRADER_DEFAULT);
    await restored;

    expect(consoleProblems).toEqual([]);
  });

  test("à la souris : un widget glissé-déposé prend la place d'un autre, gardé par le serveur", async ({
    page,
  }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "glisser");
    await openPortfolio(page, "Glisser");
    // Le glisser émulé par Playwright ne fait pas défiler la page pendant le geste : écran assez
    // haut pour les deux premiers widgets
    await page.setViewportSize({ width: 1280, height: 2400 });
    await page.goto("/dashboard?vue=detail&onglet=widgets");
    await expect
      .poll(async () => (await widgetTitles(page)).slice(0, 2))
      .toEqual([PLANET, WATCHLIST]);
    await page.getByRole("button", { name: "Personnaliser" }).click();

    // État stable avant le geste : la carte de la planète est dessinée, et ni la planète ni la
    // liste de suivi ne bougent plus (leurs données arrivent après le cadre)
    await expect(page.getByRole("group", { name: "Villes de la carte" })).toBeVisible();
    const frames = page.getByRole("list", { name: "Widgets du tableau de bord" }).locator("> li");
    const target = await stableBox(frames.nth(0));
    await stableBox(frames.nth(1));
    const handle = await stableBox(frames.nth(1).locator("[data-drag-handle]"));

    // Glisser la poignée de la liste de suivi jusqu'au milieu de la planète, pas à pas
    const dropped = layoutSaved(page, [
      "WATCHLIST",
      ...TRADER_DEFAULT_CODES.filter((code) => code !== "WATCHLIST"),
    ]);
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x + target.width / 2, target.y + 40, { steps: DRAG_STEPS });
    await page.mouse.up();
    const swapped = [WATCHLIST, PLANET, ...TRADER_DEFAULT.slice(2)];
    await expect.poll(() => widgetTitles(page)).toEqual(swapped);
    await dropped;

    await page.reload();
    await expect.poll(() => widgetTitles(page)).toEqual(swapped);
    expect(consoleProblems).toEqual([]);
  });

  test("l'en-tête et les widgets montrent les chiffres de l'API, dans les deux thèmes", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "vitrine");
    await openPortfolio(page, "Vitrine");
    // La vue détaillée d'avant le Command Center (EXT-243, ADR-110 B1)
    await page.goto("/dashboard?vue=detail");
    // La courbe est lue à l'approche (AUD-13, EXT-241) : on fait défiler jusqu'à elle
    await revealDeferredSections(page);

    // Poste de commande (EXT-89, EXT-202) : la valeur totale, telle que l'API la donne, 100 000 USD
    const hero = page.getByRole("region", { name: /Valeur du portefeuille/ });
    await expect(hero).toContainText(/100\s000,00\sUSD/);
    // Un portefeuille ouvert aujourd'hui : la variation part de son ouverture
    await expect(hero).toContainText("depuis l'ouverture, le");
    // EXT-202 : le Poste de commande ouvre sur ses quatre chiffres
    await expect(
      page.getByRole("region", { name: "Le portefeuille en quatre chiffres" }),
    ).toBeVisible();
    // Le risque est sous la ligne de flottaison : lu en devenant visible (ADR-094)
    await revealDeferredSections(page);
    await expect(page.getByRole("heading", { name: "Risque du portefeuille" })).toBeVisible();
    // La séance est dans la barre du haut, sur chaque écran : l'en-tête ne la répète plus (passe de
    // design 3). Le bouton des marchés y dit combien de places sont ouvertes
    await expect(hero).not.toContainText(/bourses? ouvertes?/);
    await expect(
      page.getByRole("button", { name: /\d+\s*\/\s*\d+ marchés ouverts/ }),
    ).toBeVisible();
    // La vue d'ensemble, accessible ; puis les widgets dans leur onglet
    await expectNoAccessibilityViolation(page);
    await page.getByRole("tab", { name: "Mes widgets" }).click();
    // Tout en liquidités : rien à mesurer, feu vert ; aucune position, ni actualité de position
    const risk = page.getByRole("region", { name: RISK });
    await expect(risk).toContainText("Feu vert · score 0 sur 100");
    await expect(page.getByRole("region", { name: POSITIONS })).toContainText(
      "Aucune position ouverte",
    );
    await expect(page.getByRole("region", { name: POSITION_NEWS })).toContainText(
      "Aucune position ouverte",
    );
    await expect(page.getByRole("group", { name: "Villes de la carte" })).toBeVisible();

    // Un seul thème dans l'application, le clair (EXT-88, décision du 24/12/2026)
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expectNoAccessibilityViolation(page);
    await page.screenshot({ path: testInfo.outputPath("tableau-vitrine.png"), fullPage: true });
    expect(consoleProblems).toEqual([]);
  });

  test("les positions vivent sur le tableau de bord : cours, feu de risque, valeur", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "positions-vivantes");
    await openPortfolio(page, "Vivant");
    const euros = await marketOrder(page, "Acheter", "EURUSD", "1000");
    const shares = await marketOrder(page, "Acheter", "KO", "20");
    // La CI ouvre toujours les places (MARKET_SESSION_HOURS) ; sur un poste, l'heure compte
    test.skip(
      !euros.includes("Ordre exécuté") || !shares.includes("Ordre exécuté"),
      "Place fermée à cette heure : les ordres attendent l'ouverture (vérifié par trading.spec.ts).",
    );

    await page.goto("/dashboard?vue=detail&onglet=widgets");
    const table = page.getByRole("table", { name: "Positions ouvertes en direct" });
    await expect(table).toContainText("EURUSD");
    await expect(table).toContainText("KO");
    // Le plus gros des deux, nommé par la ligne « À retenir »
    // La première proposition visible, la phrase entière derrière ⓘ (EXT-87)
    const positions = page.getByRole("region", { name: POSITIONS });
    await expect(positions).toContainText(/est votre plus grosse position \(/);
    await positions.getByRole("button", { name: "C'est quoi : À retenir" }).click();
    await expect(page.getByRole("dialog")).toContainText(/sur 2 en gain latent\./);
    await page.keyboard.press("Escape");
    // Le feu mesure maintenant deux instruments, une classe par instrument et l'euro
    const risk = page.getByRole("region", { name: RISK });
    await expect(risk).toContainText(/Feu (vert|orange|rouge) · score \d+ sur 100/);
    await expect(risk.getByRole("list", { name: "Raisons du feu de risque" })).toBeVisible();
    // La valeur suit les cours : liquidités et positions, frais déduits, sous les 100 000 USD ;
    // elle est en très grand dans le Poste de commande (EXT-89, EXT-202)
    await page.getByRole("tab", { name: "Poste de commande" }).click();
    await revealDeferredSections(page);
    const value = page.getByRole("region", { name: "Valeur du portefeuille" });
    await expect(value).toContainText(/\d[\d\s]*,\d{2}\sUSD/);
    await expect(value).not.toContainText(/100\s000,00\sUSD/);
    await expectNoAccessibilityViolation(page);
    await page.screenshot({
      path: testInfo.outputPath("tableau-positions-vivantes.png"),
      fullPage: true,
    });
    expect(consoleProblems).toEqual([]);
  });

  test(
    "l'administrateur voit la planète, puis l'état des services",
    ADMIN_ACCOUNT,
    async ({ page }) => {
      const consoleProblems = collectConsoleProblems(page);
      await signIn(page, "admin@floorlight.test");

      // Les widgets de l'administrateur, sous « Pilotage de la plateforme » (EXT-89)
      await page.goto("/dashboard?vue=detail&onglet=widgets");

      await expect
        .poll(async () => (await widgetTitles(page)).slice(0, 2))
        .toEqual([PLANET, "La plateforme répond-elle ?"]);
      await expect(page.getByRole("list", { name: "Services" })).toContainText("core-api");

      // « Que se passe-t-il sur les marchés ? » (étape C) : places, variations et titres en direct
      const pulse = page.getByRole("region", { name: "Que se passe-t-il sur les marchés ?" });
      await expect(page.getByRole("list", { name: "Marchés maintenant" })).toBeVisible();
      // Le registre des places du monde se rejoint depuis le tableau de bord (EXT-26)
      await expect(pulse.getByRole("link", { name: "Toutes les places du monde" })).toHaveAttribute(
        "href",
        "/markets/places",
      );
      await expect(
        page.getByRole("list", { name: "Plus fortes variations du jour" }),
      ).toBeVisible();
      await expect(page.getByRole("list", { name: "Derniers titres" })).toBeVisible();
      await expectNoAccessibilityViolation(page);
      // Plein écran par l'API du navigateur, et retour
      await page.getByRole("button", { name: "Plein écran" }).click();
      await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
      await expect(pulse.getByRole("button", { name: "Quitter le plein écran" })).toBeVisible();
      await pulse.getByRole("button", { name: "Quitter le plein écran" }).click();
      await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
      expect(consoleProblems).toEqual([]);
    },
  );
});
