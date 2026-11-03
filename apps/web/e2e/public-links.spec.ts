import { expect, type Page, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/** Les pages publiques dont on suit chaque lien (en-tête, accueil, pied de page, contenu). */
const PUBLIC_PAGES = [
  "/",
  "/markets",
  "/discover",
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

/**
 * B2 (pages publiques finales) : chaque lien des pages publiques mène à une vraie page. Sans
 * session, un écran réservé renvoie à la connexion, qui garde l'adresse demandée ; avec une session,
 * on arrive sur l'écran demandé, jamais sur une page introuvable ni sur un autre écran.
 */
test.describe("liens des pages publiques", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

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

  test("chaque lien « source » de l'accueil mène à une méthode publiée ou à une adresse officielle", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const consoleProblems = collectConsoleProblems(page);
    // Le registre des sources, lu dans l'API publique : les seules adresses externes admises
    const sources = (await (await page.request.get("/api/v1/market/public/sources")).json()) as {
      url: string | null;
    }[];
    const inflation = (await (
      await page.request.get("/api/v1/market/public/world-inflation")
    ).json()) as { source: { url: string | null } | null };
    const officialUrls = new Set(
      [...sources.map((source) => source.url), inflation.source?.url].filter(
        (url): url is string => typeof url === "string",
      ),
    );

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // Toutes les sections se chargent à leur approche : on parcourt la page jusqu'en bas
    for (let position = 0; position < 8_000; position += 600) {
      await page.mouse.wheel(0, 600);
      await page.waitForTimeout(60);
    }
    await expect(
      page.getByRole("region", { name: "Économie" }).getByText("À retenir"),
    ).toBeVisible();
    const sourceLinks = page.getByRole("link", { name: /^Source : / });
    const hrefs = await sourceLinks.evaluateAll((links) =>
      links.map((link) => ({
        href: link.getAttribute("href") ?? "",
        target: link.getAttribute("target"),
        rel: link.getAttribute("rel"),
      })),
    );

    const anchors = new Set<string>();
    for (const link of hrefs) {
      if (link.href.startsWith("/")) {
        const target = new URL(link.href, page.url());
        expect(target.pathname, link.href).toBe("/sources");
        anchors.add(target.hash.slice(1));
      } else {
        expect(link.href, "adresse officielle en HTTPS").toMatch(/^https:\/\//);
        expect(officialUrls.has(link.href), `${link.href} absente du registre des sources`).toBe(
          true,
        );
        expect(link.target).toBe("_blank");
        expect(link.rel).toBe("noopener noreferrer");
      }
    }
    // Les chiffres toujours présents ont leur lien ; ceux qui attendent leurs données (vitrine des
    // stratégies calculée quelques minutes après le démarrage) sont vérifiés s'ils sont affichés
    for (const always of [
      "methode-catalogue",
      "methode-places-ouvertes",
      "methode-variations",
      "methode-classements",
    ]) {
      expect(anchors.has(always), always).toBe(true);
    }
    // Chaque ancre visée existe sur la page des sources
    await page.goto("/sources");
    await expect(page.getByRole("heading", { level: 3 }).first()).toBeVisible();
    for (const anchor of anchors) {
      await expect(page.locator(`[id="${anchor}"]`), anchor).toHaveCount(1);
    }
    expect(consoleProblems).toEqual([]);
  });
});
