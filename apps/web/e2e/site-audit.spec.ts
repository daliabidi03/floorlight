import { expect, type Page, test, type TestInfo } from "@playwright/test";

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

/**
 * Audit du site (section 3 de la demande du 04/11/2026) : pour chaque rôle, chaque écran et chaque
 * lien interne qu'il contient. Une page ne doit jamais montrer une valeur technique, un code
 * interne, un identifiant d'exigence, une date ou un nombre hors du format français. La vitrine du
 * système de design est visitée, sans ce contrôle : ses exemples montrent ces codes.
 */
const TECHNICAL_ID = "identifiant technique";
const ENGLISH_NUMBER = "nombre au format anglais";
/**
 * Les titres externes restent dans la langue de leur éditeur. Les textes de Floorlight sont
 * toujours contrôlés, y compris quand ils suivent immédiatement un titre de presse.
 */
const FOREIGN_QUOTES = '[lang]:not([lang="fr"])';
const EXTERNAL_TITLES = "[data-external-title]";
const ENGLISH_MESSAGE = "message en anglais";
/** Le journal d'audit montre l'identifiant de chaque cible : c'est sa raison d'être. */
const AUDIT_LOG = "/admin/audit-log";
const TEXT_DEFECTS: [string, RegExp][] = [
  ["valeur technique", /\b(undefined|NaN|Infinity|Invalid Date)\b|\[object Object\]/],
  ["valeur nulle affichée", /(^|\s)null(\s|$)/m],
  [
    "code interne",
    /\b(REAL_DELAYED|HISTORICAL_REPLAY|SIMULATED|PARTIALLY_FILLED|STOP_LIMIT|FILLED|PENDING|REJECTED|EXPIRED|CANCELLED|EQUITY|COMMODITY|FOREX|CONVENTIONAL|ISLAMIC|MARKET_CLOSED|TRADER|INSTRUCTOR|ANALYST|BUY|SELL)\b/,
  ],
  ["identifiant d'exigence", /\b(TRD|NFR|SEC|OBJ|EXT|ADR|IA-PRD|ST-SCN|REF|CTX)-\d+/],
  ["date au format ISO", /\b20\d{2}-\d{2}-\d{2}\b/],
  // « 98,493 » est un prix français à trois décimales : seul un groupement net est anglais
  [ENGLISH_NUMBER, /\b\d{1,3}(,\d{3}){2,}\b|\b\d{1,3},\d{3}\.\d+\b/],
  [TECHNICAL_ID, /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-/],
  [ENGLISH_MESSAGE, /\b(Loading|Submit|Failed to|Not found|Unauthorized|Something went wrong)\b/],
];
const NOT_FOUND = "Page introuvable";
/**
 * Liens et textes tournent à chaque CI. `task audit:site` ajoute axe dans les deux thèmes et les
 * quatre largeurs sur chaque page : treize minutes de plus, pour une revue, pas pour chaque commit.
 */
const isFullAudit = process.env.E2E_SITE_AUDIT === "1";
/** Arrondi possible entre un total et ses deux parties, arrondies chacune. */
const CENT = 0.011;
/** Écart admis entre deux écrans : quelques cotations, pas une autre méthode de calcul. */
const TICK_TOLERANCE = 0.005;
/** Largeurs de la section 3 de la demande. */
const WIDTHS = [1440, 768, 390, 320];
const AUDIT_HEIGHT = 900;
const LAYOUT_SETTLE_MS = 200;
/** Vitrine du système de design, pour les développeurs : ses exemples montrent ces codes. */
const STYLE_GUIDE = "/design";
/** Fiches d'un même type visitées : leur gabarit est le même. */
const SAMPLES_PER_TEMPLATE = 2;
const AUDIT_TIMEOUT_MS = 30 * 60_000;

const VISITOR_START = ["/", "/discover", "/markets", "/learn", "/sources", "/about", "/register"];
const CLIENT_START = [
  "/dashboard",
  "/markets",
  "/markets#actualites",
  "/markets#economie",
  "/markets/KO",
  "/markets/UST-2031",
  "/markets/GC",
  "/markets/EURUSD",
  "/trade?symbol=KO",
  "/portfolios",
  "/transactions",
  "/strategies",
  "/my-analyses",
  "/ai-agent",
  "/academy",
  "/academy/progress",
  "/academy/advanced-strategies",
  "/academy/scenarios",
  "/arena",
  "/arena?onglet=defis",
  "/profile",
  "/sources",
];
const ADMIN_START = [
  "/admin/users",
  "/admin/market-data",
  "/admin/simulation-settings",
  "/admin/market-scenarios",
  "/admin/statistics",
  "/admin/statistics?onglet=arene",
  "/admin/learning-content",
  "/admin/ai-models",
  "/admin/ai-data",
  "/stress-testing",
  "/academy/learners",
  "/admin/supervision",
  "/admin/audit-log",
];

interface Finding {
  page: string;
  kind: string;
  excerpt: string;
}

/** Forme d'une adresse : `/markets/KO` et `/markets/AIR` sont le même gabarit. */
function templateOf(path: string): string {
  const [pathname = ""] = path.split(/[?#]/);
  return pathname
    .split("/")
    .map((part, index) => (index > 1 && /[A-Z0-9-]{1,}$/.test(part) ? ":id" : part))
    .join("/");
}

async function internalLinks(page: Page): Promise<string[]> {
  const hrefs = await page
    .locator("a[href]")
    .evaluateAll((links) =>
      links.map((link) => link.getAttribute("href") ?? "").filter((href) => href.startsWith("/")),
    );
  return [...new Set(hrefs)].sort();
}

async function auditText(page: Page, path: string, findings: Finding[]): Promise<void> {
  const { text, withoutTitles, withoutForeignQuotes } = await page.locator("body").evaluate(
    (body, { externalTitles, foreignQuotes }) => {
      if (!(body instanceof HTMLBodyElement)) throw new Error("Corps de page introuvable");
      const pageBody = body;
      // Masque les nœuds pendant la lecture pour préserver une chaîne identique ailleurs dans l’UI.
      function visibleTextWithout(selector: string) {
        const excluded = [...pageBody.querySelectorAll<HTMLElement>(selector)].map((node) => ({
          node,
          previousStyle: node.getAttribute("style"),
        }));
        try {
          for (const { node } of excluded) node.style.setProperty("visibility", "hidden");
          return pageBody.innerText;
        } finally {
          for (const { node, previousStyle } of excluded) {
            if (previousStyle === null) node.removeAttribute("style");
            else node.setAttribute("style", previousStyle);
          }
        }
      }
      return {
        text: pageBody.innerText,
        withoutTitles: visibleTextWithout(externalTitles),
        withoutForeignQuotes: visibleTextWithout(`${externalTitles}, ${foreignQuotes}`),
      };
    },
    { externalTitles: EXTERNAL_TITLES, foreignQuotes: FOREIGN_QUOTES },
  );
  for (const [kind, pattern] of TEXT_DEFECTS) {
    const audited =
      kind === ENGLISH_NUMBER
        ? withoutForeignQuotes
        : kind === ENGLISH_MESSAGE
          ? withoutTitles
          : text;
    const match = pattern.exec(audited);
    const isTraceableId = path === AUDIT_LOG && kind === TECHNICAL_ID;
    if (match !== null && !isTraceableId) {
      const start = Math.max(0, match.index - 40);
      findings.push({
        page: path,
        kind,
        excerpt: audited.slice(start, match.index + 60).replace(/\s+/g, " "),
      });
    }
  }
  if (await page.getByText(NOT_FOUND).count()) {
    findings.push({ page: path, kind: "lien mort", excerpt: NOT_FOUND });
  }
}

/** Aucune largeur ne doit faire défiler la page sur le côté. */
async function auditWidths(page: Page, path: string, findings: Finding[]): Promise<void> {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: AUDIT_HEIGHT });
    await page.waitForTimeout(LAYOUT_SETTLE_MS);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (overflow > 0) {
      findings.push({
        page: path,
        kind: `débordement à ${String(width)} px`,
        excerpt: `${String(overflow)} px`,
      });
    }
  }
  await page.setViewportSize({ width: 1440, height: AUDIT_HEIGHT });
}

/**
 * axe-core sur la page réelle, dans le thème de son espace : clair pour la partie publique, sombre
 * pour l'application (EXT-88). Un thème forcé que personne ne voit donnait de faux constats (AUD-26).
 */
async function auditAccessibility(page: Page, path: string, findings: Finding[]): Promise<void> {
  const theme = await page.evaluate(() => document.documentElement.dataset.theme ?? "dark");
  const results = await analyzeAccessibility(page);
  for (const violation of results.violations) {
    findings.push({
      page: path,
      kind: `axe ${theme} ${violation.id}`,
      excerpt: `${String(violation.nodes.length)} : ${violation.nodes[0]?.target.join(" ") ?? ""}`,
    });
  }
}

async function crawl(page: Page, starts: string[], testInfo: TestInfo): Promise<void> {
  const consoleProblems = collectConsoleProblems(page);
  const findings: Finding[] = [];
  const visited = new Set<string>();
  const perTemplate = new Map<string, number>();
  const queue = [...starts];
  while (queue.length > 0) {
    const path = queue.shift() ?? "";
    if (visited.has(path) || path.startsWith("/login") || path.startsWith("/logout")) {
      continue;
    }
    const template = templateOf(path);
    const seen = perTemplate.get(template) ?? 0;
    if (seen >= SAMPLES_PER_TEMPLATE && !starts.includes(path)) {
      continue;
    }
    perTemplate.set(template, seen + 1);
    visited.add(path);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 20_000 });
    await page.waitForLoadState("networkidle");
    if (path !== STYLE_GUIDE) {
      await auditText(page, path, findings);
      if (isFullAudit) {
        await auditWidths(page, path, findings);
        await auditAccessibility(page, path, findings);
      }
    }
    queue.push(...(await internalLinks(page)));
  }
  await testInfo.attach("audit", {
    body: JSON.stringify({ visited: [...visited], findings }, null, 1),
    contentType: "application/json",
  });
  expect(findings).toEqual([]);
  expect(consoleProblems).toEqual([]);
}

/** Le montant écrit juste après un libellé, à la française (« 99 984,26 USD »). */
function amountAfter(text: string, label: string): number {
  const after = text.slice(text.indexOf(label) + label.length);
  const match = /(\d[\d\s\u00a0\u202f]*,\d{2})\s*USD/.exec(after);
  if (match?.[1] === undefined) {
    throw new Error(`Aucun montant après « ${label} »`);
  }
  return Number(match[1].replace(/[\s\u00a0\u202f]/g, "").replace(",", "."));
}

async function mainText(page: Page): Promise<string> {
  return page.locator("#main-content").innerText();
}

test.describe("mêmes chiffres partout", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("le total d'un portefeuille est le même sur chaque écran et se décompose au centime", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await signInAsNewClient(page, "chiffres");
    await page.goto("/portfolios");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").fill("Cohérence");
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Cohérence" })).toBeVisible();
    const portfolioUrl = page.url();
    await marketOrder(page, "Acheter", "KO", "5");
    await marketOrder(page, "Acheter", "EURUSD", "1000");

    await page.goto("/portfolios");
    await expect(page.getByText("Valeur investie").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    const list = await mainText(page);
    const total = amountAfter(list, "Valeur totale");
    const cash = amountAfter(list, "Liquidités\n");
    const invested = amountAfter(list, "Valeur investie");
    // Les trois chiffres d'une même réponse : liquidités + investi = total, à l'arrondi près
    expect(Math.abs(cash + invested - total)).toBeLessThanOrEqual(CENT);

    // D'un écran à l'autre, seul le cours a pu bouger
    // Le tableau de bord (EXT-89) : « Valeur du portefeuille », en très grand, dans la vue détaillée
    // (EXT-243, ADR-110 B1)
    await page.goto("/dashboard?vue=detail");
    // La courbe est lue à l'approche (AUD-13, EXT-241)
    await revealDeferredSections(page);
    await expect(page.getByText(/^Valeur du portefeuille/).first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    const dashboard = amountAfter(await mainText(page), "Valeur du portefeuille");
    expect(Math.abs(dashboard - total) / total).toBeLessThan(TICK_TOLERANCE);

    await page.goto(portfolioUrl);
    await expect(page.getByRole("heading", { level: 1, name: "Cohérence" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    const detail = amountAfter(await mainText(page), "Valeur totale");
    expect(Math.abs(detail - total) / total).toBeLessThan(TICK_TOLERANCE);
  });
});

test.describe("audit du site, écran par écran", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("visiteur", async ({ page }, testInfo) => {
    test.setTimeout(AUDIT_TIMEOUT_MS);
    await crawl(page, VISITOR_START, testInfo);
  });

  test("client", async ({ page }, testInfo) => {
    test.setTimeout(AUDIT_TIMEOUT_MS);
    await signIn(page, "trader@floorlight.test");
    await crawl(page, CLIENT_START, testInfo);
  });

  test("administrateur", ADMIN_ACCOUNT, async ({ page }, testInfo) => {
    test.setTimeout(AUDIT_TIMEOUT_MS);
    await signIn(page, "admin@floorlight.test");
    await crawl(page, ADMIN_START, testInfo);
  });
});

test("l’audit distingue un titre cité d’un message d’interface identique", async ({ page }) => {
  await page.setContent("<main><cite data-external-title>Loading</cite></main>");
  const findings: Finding[] = [];

  await auditText(page, "/audit", findings);
  expect(findings).toEqual([]);

  await page.locator("main").evaluate((main) => {
    main.append(" Loading");
  });
  await auditText(page, "/audit", findings);
  expect(findings).toEqual([
    { page: "/audit", kind: ENGLISH_MESSAGE, excerpt: expect.stringMatching(/^\s*Loading$/) },
  ]);
});
