import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/** Un écran haut et les 8 lignes d'avance : jamais les 1 113 instruments du catalogue. */
const MAX_DRAWN_ROWS = 30;
/** NFR-01 : un prix généré s'affiche moins d'1 seconde après sa génération. */
const MAX_DISPLAY_DELAY_MS = 1_000;
const SAMPLES = 10;

/**
 * Relève, dans le navigateur, le délai entre la génération de chaque prix (data-generated-at,
 * horodatage du moteur de marché) et son affichage dans l'en-tête de la fiche.
 */
async function measureDisplayDelays(card: Locator, samples: number): Promise<number[]> {
  return card.evaluate(
    (element, count) =>
      new Promise<number[]>((resolve) => {
        const delays: number[] = [];
        const seen = new Set<string>();
        const observer = new MutationObserver(() => {
          const generatedAt = element
            .querySelector("[data-generated-at]")
            ?.getAttribute("data-generated-at");
          if (generatedAt === null || generatedAt === undefined || seen.has(generatedAt)) {
            return;
          }
          seen.add(generatedAt);
          delays.push(Date.now() - Date.parse(generatedAt));
          if (delays.length >= count) {
            observer.disconnect();
            resolve(delays);
          }
        });
        observer.observe(element, { childList: true, subtree: true, attributes: true });
      }),
    samples,
  );
}

/**
 * Tranche 2 de la Phase 3 sur la plateforme réelle : moteur de marché → Redis → core-api →
 * WebSocket authentifié (gateway, Nginx) → navigateur (UI-06, SEC-06, NFR-01).
 */
test.describe("cotations en temps réel sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un prix généré s'affiche en moins d'1 seconde, en direct par WebSocket", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "trader@floorlight.test");

    // Le BTA tunisien est simulé dans tous les modes (aucune courbe de taux officielle publiée,
    // ADR-014) et bouge à chaque seconde de séance : en Réel différé (mode par défaut, ADR-010),
    // les cours réels n'arrivent qu'une fois par minute, les courbes officielles une fois par jour
    await page.goto("/markets/TN-2033");
    const card = page.getByRole("region", { name: "Cotation", exact: true });
    await expect(card.getByText(/Mis à jour à/)).toBeVisible();
    // La nature du cours est dite une fois, dans l'en-tête, à côté du cours (ADR-115)
    await expect(
      page.locator('[data-instrument-quote="header"]').getByText("Simulé", { exact: true }),
      "Le marché doit bouger : lancer la plateforme avec MARKET_SESSION_HOURS=ignored hors séance",
    ).toBeVisible();

    // Le cours s'affiche une seule fois au premier écran, dans l'en-tête de la fiche (EXT-242) ;
    // la carte « Cotation » garde son heure et sa provenance
    const delays = await measureDisplayDelays(
      page.locator('[data-instrument-quote="header"]'),
      SAMPLES,
    );

    testInfo.annotations.push({
      type: "NFR-01",
      description: `délais d'affichage (ms) : ${delays.join(", ")}`,
    });
    expect(delays).toHaveLength(SAMPLES);
    expect(Math.max(...delays)).toBeLessThan(MAX_DISPLAY_DELAY_MS);
    await page.screenshot({
      path: testInfo.outputPath("fiche-actif-en-direct.png"),
      fullPage: true,
    });
    expect(consoleProblems).toEqual([]);
  });

  test("l'écran Marchés et le bandeau affichent les cotations en direct du catalogue", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "analyste@floorlight.test");

    await page.goto("/markets");
    const table = page.getByRole("table", { name: "Instruments" });
    // 1 113 instruments au catalogue (ADR-016) : seules les lignes dessinées (celles de l'écran et
    // 8 d'avance, liste virtuelle) suivent leur cotation ; le bandeau, les 62 du catalogue d'origine
    await expect(table.locator("[data-generated-at]").first()).toBeVisible();
    await expect
      .poll(async () => table.locator("[data-generated-at]").count())
      .toBe(await table.locator("[role=rowgroup] [role=row]").count());
    expect(await table.locator("[data-generated-at]").count()).toBeLessThan(MAX_DRAWN_ROWS);
    const band = page.getByRole("region", { name: "Bandeau des cotations" });
    // USDTND et EURTND viennent du site de la BCT, parfois injoignable depuis la CI : sans son
    // cours, le bandeau ne les montre pas. Les 60 autres, eux, y sont tous
    const notFromBct = page.locator(':not([href$="/USDTND"]):not([href$="/EURTND"])');
    await expect(band.getByRole("link").and(notFromBct)).toHaveCount(60);
    await page.screenshot({ path: testInfo.outputPath("marches-en-direct.png"), fullPage: true });
    expect(consoleProblems).toEqual([]);
  });

  test("un lien du bandeau presque sorti par la gauche ne passe pas sur le menu (WCAG 2.5.8)", async ({
    page,
  }) => {
    await signIn(page, "trader@floorlight.test");
    await page.goto("/markets");
    const band = page.getByRole("region", { name: "Bandeau des cotations" });
    const track = band.locator("div.animate-ticker");
    await track.waitFor();
    // La piste est figée là où le lien le plus large n'a plus que 6 px visibles : sa boîte, rognée
    // à l'écran, s'étend sous le menu latéral (cas trouvé par le parcours du risque, ADR-013 D12)
    const symbol = await track.evaluate((element) => {
      const clipLeft = element.parentElement?.getBoundingClientRect().left ?? 0;
      const widest = [...element.querySelectorAll<HTMLAnchorElement>("ul:first-child a")].reduce(
        (best, link) =>
          link.getBoundingClientRect().width > best.getBoundingClientRect().width ? link : best,
      );
      const rect = widest.getBoundingClientRect();
      const offset = rect.left + rect.width - clipLeft - 6;
      (element as HTMLElement).style.animation = "none";
      (element as HTMLElement).style.transform = `translateX(-${String(offset)}px)`;
      return widest.getAttribute("href") ?? "";
    });
    // Le lien à moitié sorti n'est plus cliquable ni focalisable le temps de sortir
    await expect(band.locator(`ul:first-child a[href="${symbol}"]`)).toHaveAttribute("inert", "");

    const result = await new AxeBuilder({ page }).withRules(["target-size"]).analyze();

    expect(
      result.violations.flatMap((violation) => violation.nodes.map((node) => node.target)),
    ).toEqual([]);
  });
});
