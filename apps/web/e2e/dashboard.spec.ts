import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { marketOrder } from "./orders";
import {
  ADMIN_ACCOUNT,
  collectConsoleProblems,
  isAgainstRunningStack,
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
const TRADER_DEFAULT = [
  PLANET,
  MARKETS,
  PERFORMANCE,
  ALLOCATION,
  RISK,
  POSITIONS,
  ALERTS,
  POSITION_NEWS,
  TRANSACTIONS,
];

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
    await expect.poll(() => widgetTitles(page)).toEqual(TRADER_DEFAULT);

    // Au clavier : retirer les actualités des positions, monter les alertes
    await page.getByRole("button", { name: "Personnaliser" }).click();
    await page.getByRole("button", { name: "Retirer « Actualités de mes positions »" }).click();
    await page.getByRole("button", { name: "Monter « Alertes de risque »" }).click();
    const afterKeyboard = [
      PLANET,
      MARKETS,
      PERFORMANCE,
      ALLOCATION,
      RISK,
      ALERTS,
      POSITIONS,
      TRANSACTIONS,
    ];
    await expect.poll(() => widgetTitles(page)).toEqual(afterKeyboard);
    // À la souris : glisser les marchés en direct sur la planète. Le glisser émulé par Playwright ne fait
    // pas défiler la page pendant le geste : écran assez haut pour les deux.
    await page.setViewportSize({ width: 1280, height: 2400 });
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    const frames = page.getByRole("list", { name: "Widgets du tableau de bord" }).locator("> li");
    await frames
      .nth(1)
      .locator("[data-drag-handle]")
      .dragTo(frames.nth(0), { targetPosition: { x: 40, y: 30 } });
    const afterDrag = [
      MARKETS,
      PLANET,
      PERFORMANCE,
      ALLOCATION,
      RISK,
      ALERTS,
      POSITIONS,
      TRANSACTIONS,
    ];
    await expect.poll(() => widgetTitles(page)).toEqual(afterDrag);
    await expectNoAccessibilityViolation(page);
    await page.screenshot({
      path: testInfo.outputPath("tableau-personnalise.png"),
      fullPage: true,
    });

    // Gardé par le serveur : la même disposition après rechargement
    await page.reload();
    await expect.poll(() => widgetTitles(page)).toEqual(afterDrag);
    await page.getByRole("button", { name: "Personnaliser" }).click();
    await page.getByRole("button", { name: "Revenir à la disposition par défaut" }).click();
    await expect.poll(() => widgetTitles(page)).toEqual(TRADER_DEFAULT);

    expect(consoleProblems).toEqual([]);
  });

  test("l'en-tête et les widgets montrent les chiffres de l'API, dans les deux thèmes", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "vitrine");
    await openPortfolio(page, "Vitrine");
    await page.goto("/dashboard");

    // Valeur totale, telle que l'API la donne : tout en liquidités, 100 000 USD
    const hero = page.getByRole("region", { name: "Portefeuille Vitrine" });
    await expect(hero).toContainText(/100\s000,00\sUSD/);
    // Un portefeuille ouvert aujourd'hui : la variation part de son ouverture
    await expect(hero).toContainText("depuis l'ouverture du portefeuille");
    // Séance (étape C) : les bourses ouvertes, puis les instruments négociables maintenant

    await expect(hero).toContainText(/bourses? ouvertes? sur \d+/);

    await expect(hero).toContainText(/instruments? négociables? maintenant sur \d+/);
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

    for (const theme of ["dark", "light"] as const) {
      const html = page.locator("html");
      if ((await html.getAttribute("data-theme")) !== theme) {
        await page.getByRole("button", { name: /Passer au thème/ }).click();
        await expect(html).toHaveAttribute("data-theme", theme);
      }
      await expectNoAccessibilityViolation(page);
      await page.screenshot({
        path: testInfo.outputPath(`tableau-vitrine-${theme}.png`),
        fullPage: true,
      });
    }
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

    await page.goto("/dashboard");
    const table = page.getByRole("table", { name: "Positions ouvertes en direct" });
    await expect(table).toContainText("EURUSD");
    await expect(table).toContainText("KO");
    // Le plus gros des deux, nommé par la ligne « À retenir »
    await expect(page.getByRole("region", { name: POSITIONS })).toContainText(
      /est votre plus grosse position .* sur 2 en gain latent\./,
    );
    // Le feu mesure maintenant deux instruments, une classe par instrument et l'euro
    const risk = page.getByRole("region", { name: RISK });
    await expect(risk).toContainText(/Feu (vert|orange|rouge) · score \d+ sur 100/);
    await expect(risk.getByRole("list", { name: "Raisons du feu de risque" })).toBeVisible();
    // La valeur suit les cours : liquidités et positions, frais déduits, sous les 100 000 USD
    const hero = page.getByRole("region", { name: "Portefeuille Vivant" });
    await expect(hero).toContainText(/\d[\d\s]*,\d{2}\sUSD/);
    await expect(hero).not.toContainText(/^100\s000,00\sUSD/);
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

      await page.goto("/dashboard");

      await expect
        .poll(async () => (await widgetTitles(page)).slice(0, 2))
        .toEqual([PLANET, "La plateforme répond-elle ?"]);
      await expect(page.getByRole("list", { name: "Services" })).toContainText("core-api");

      // « Que se passe-t-il sur les marchés ? » (étape C) : places, variations et titres en direct
      const pulse = page.getByRole("region", { name: "Que se passe-t-il sur les marchés ?" });
      await expect(page.getByRole("list", { name: "Places de cotation maintenant" })).toBeVisible();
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
