import { expect, type Page, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/** Les pages publiques dont on suit chaque lien (en-tête, accueil, pied de page, contenu). */
const PUBLIC_PAGES = [
  "/",
  "/markets",
  "/discover",
  "/discover/trading-floor",
  "/learn",
  "/sources",
  "/about",
  "/login",
  "/register",
];
/** Titre (pour les lecteurs d'écran) de la page d'une adresse inconnue. */
const NOT_FOUND = "Page introuvable";

/**
 * Chaque page finit de charger avant la suivante, comme pour une vraie visite : enchaîner une
 * trentaine d'écrans (dix à vingt appels chacun) sans attendre dépassait la limite du gateway par
 * compte et par adresse IP (20 requêtes par seconde, rafale de 80), et les 429 tombaient dans la
 * console (constaté le 03/11/2026 quand l'ADR-029 a ajouté Marchés, Apprendre et Sources).
 */
async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle");
}

/** Les liens internes d'une page, sans doublon : chemins et ancres. */
async function internalLinks(page: Page): Promise<string[]> {
  const hrefs = await page
    .locator("a[href]")
    .evaluateAll((links) =>
      links.map((link) => link.getAttribute("href") ?? "").filter((href) => href.startsWith("/")),
    );
  return [...new Set(hrefs)].sort();
}

interface SourceAddress {
  href: string;
  target: string | null;
  rel: string | null;
  text: string;
}

/** Le survol de chaque chiffre de l'accueil, puis la vérification de chaque adresse en ligne. */
const HINTS_TIMEOUT_MS = 300_000;
/** Les quatre marchés (ADR-063). */
const MIN_SOURCE_QUESTIONS = 4;
const LINK_TIMEOUT_MS = 15_000;
const WHOLE_PAGE_PX = 11_000;
const WHEEL_STEP_PX = 600;
const WHEEL_PAUSE_MS = 80;
/** Une page disparue ; un site qui refuse les robots est vivant (ADR-014 D7). */
const DEAD_STATUSES = [404, 410];

/** Les sites officiels du registre : sources citées, places et banques centrales. */
async function officialHosts(page: Page): Promise<Set<string>> {
  const read = async <Body>(path: string) => (await (await page.request.get(path)).json()) as Body;
  const sources = await read<{ url: string | null }[]>("/api/v1/market/public/sources");
  const { places } = await read<{ places: { officialOrigin: { url: string } | null }[] }>(
    "/api/v1/market/public/places",
  );
  const { byAssetClass } = await read<{ byAssetClass: { origins: { url: string }[] }[] }>(
    "/api/v1/market/public/figures",
  );
  const urls = [
    ...sources.map((source) => source.url),
    ...places.map((place) => place.officialOrigin?.url ?? null),
    ...byAssetClass.flatMap((share) => share.origins.map((origin) => origin.url)),
  ];
  return new Set(urls.flatMap((url) => (url === null ? [] : [new URL(url).host])));
}

/** Un article mène chez son éditeur : hors du registre, seule la presse citée par son flux. */
function isPressArticle(href: string, official: Set<string>): boolean {
  const { host, pathname } = new URL(href);
  return official.has(host) || pathname.length > 1;
}

async function scrollToTheEnd(page: Page): Promise<void> {
  for (let position = 0; position < WHOLE_PAGE_PX; position += WHEEL_STEP_PX) {
    await page.mouse.wheel(0, WHEEL_STEP_PX);
    await page.waitForTimeout(WHEEL_PAUSE_MS);
  }
}

/** Les liens de la fiche d'un chiffre de l'accueil, ouverte au clic sur le chiffre (EXT-20, EXT-92). */
async function addressesOfQuestion(page: Page, index: number): Promise<SourceAddress[]> {
  const question = page.getByRole("button", { name: /: d'où vient ce chiffre \?$/ }).nth(index);
  await question.scrollIntoViewIfNeeded();
  await question.click();
  const card = page.getByRole("dialog");
  await expect(card).toBeVisible();
  const links = await card.getByRole("link").evaluateAll((items) =>
    items.map((link) => ({
      href: link.getAttribute("href") ?? "",
      target: link.getAttribute("target"),
      rel: link.getAttribute("rel"),
      text: link.textContent.trim(),
    })),
  );
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  return links;
}

/** Une adresse vivante : ni 404, ni 410, ni domaine disparu. Un délai dépassé ne prouve rien. */
async function expectNotDead(page: Page, href: string): Promise<void> {
  try {
    const response = await page.request.get(href, {
      timeout: LINK_TIMEOUT_MS,
      failOnStatusCode: false,
    });
    expect(DEAD_STATUSES, href).not.toContain(response.status());
  } catch (error) {
    expect(String(error), href).not.toMatch(/ENOTFOUND|EAI_AGAIN.*NXDOMAIN/);
  }
}

/**
 * B2 (pages publiques finales) : chaque lien des pages publiques mène à une vraie page. Sans
 * session, un écran réservé renvoie à la connexion, qui garde l'adresse demandée ; avec une session,
 * on arrive sur l'écran demandé, jamais sur une page introuvable ni sur un autre écran.
 */
test.describe("liens des pages publiques", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("robots.txt est un vrai fichier texte, qui laisse lire les pages publiques (AUD-34)", async ({
    request,
  }) => {
    const robots = await request.get("/robots.txt");

    expect(robots.status()).toBe(200);
    expect(robots.headers()["content-type"]).toContain("text/plain");
    const text = await robots.text();
    expect(text).toContain("User-agent: *");
    expect(text).not.toMatch(/^Disallow: \/$/m);
  });

  test("sans session : chaque lien mène à sa page, ou à la connexion qui la garde", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const consoleProblems = collectConsoleProblems(page);
    const visited = new Set<string>();
    for (const start of PUBLIC_PAGES) {
      await page.goto(start);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      for (const href of await internalLinks(page)) {
        if (visited.has(href)) {
          continue;
        }
        visited.add(href);
        await page.goto(href);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await settle(page);
        await expect(page.getByText(NOT_FOUND)).toHaveCount(0);
        const landed = new URL(page.url());
        const wanted = new URL(href, landed);
        if (landed.pathname === "/login" && wanted.pathname !== "/login") {
          expect(landed.searchParams.get("redirection"), href).toBe(
            wanted.pathname + wanted.search,
          );
        } else {
          expect(landed.pathname, href).toBe(wanted.pathname);
        }
      }
    }
    expect(consoleProblems).toEqual([]);
  });

  test("avec une session : chaque lien mène à la page demandée", async ({ page }) => {
    test.setTimeout(180_000);
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "trader@floorlight.test");
    const visited = new Set<string>();
    for (const start of ["/", "/discover", "/learn", "/sources", "/about"]) {
      await page.goto(start);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      for (const href of await internalLinks(page)) {
        if (visited.has(href) || href.startsWith("/login") || href.startsWith("/register")) {
          continue;
        }
        visited.add(href);
        await page.goto(href);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await settle(page);
        await expect(page.getByText(NOT_FOUND)).toHaveCount(0);
        const landed = new URL(page.url());
        expect(landed.pathname, href).toBe(new URL(href, landed).pathname);
      }
    }
    expect(consoleProblems).toEqual([]);
  });

  test("chaque chiffre de l'accueil a une fiche : lien externe, officiel et valide", async ({
    page,
  }) => {
    test.setTimeout(HINTS_TIMEOUT_MS);
    const consoleProblems = collectConsoleProblems(page);
    const official = await officialHosts(page);

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await scrollToTheEnd(page);
    await expect(
      page.getByRole("list").filter({ hasText: "Matières premières" }).first(),
    ).toContainText(/\d\s*instruments/);

    const questions = page.getByRole("button", { name: /: d'où vient ce chiffre \?$/ });
    const questionCount = await questions.count();
    expect(questionCount, "les chiffres de la page").toBeGreaterThanOrEqual(MIN_SOURCE_QUESTIONS);
    const links: SourceAddress[] = [];
    for (let index = 0; index < questionCount; index += 1) {
      links.push(...(await addressesOfQuestion(page, index)));
    }

    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.href, "adresse en HTTPS").toMatch(/^https:\/\//);
      expect(new URL(link.href).host, "jamais une page de Floorlight").not.toMatch(
        /localhost|floorlight/,
      );
      expect(link.target).toBe("_blank");
      expect(link.rel).toBe("noopener noreferrer");
      expect(link.text, "le mot « source », jamais l'adresse").toBe("source");
    }
    const registered = links.filter((link) => !isPressArticle(link.href, official));
    expect(registered, "chaque adresse hors presse vient du registre officiel").toEqual([]);

    for (const href of new Set(links.map((link) => link.href))) {
      if (official.has(new URL(href).host)) {
        await expectNotDead(page, href);
      }
    }
    expect(consoleProblems).toEqual([]);
  });
});
