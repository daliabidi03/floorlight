// Visite complète EXT-241 (partie A) : chaque page de pages.json, avec chaque rôle qui y a accès,
// à 1 440 et 390 px (et 1 024 px pour les pages de travail), sur la plateforme réelle.
// Usage : node visite.mjs <dossier de sortie> [pages.json] [--etats]
//   --etats : passe des états provoqués (chargement retenu, erreur 503 simulée) sur une copie
//   interceptée des réponses, dans le navigateur seulement ; la plateforme n'est jamais modifiée.
// Le mot de passe des comptes de démonstration est lu dans .env et n'est jamais affiché.
// Relevés par page, rôle et largeur : console (erreurs, avertissements), requêtes API en 4xx/5xx et
// 429, débordement horizontal, textes visibles sous 12 px, axe (WCAG 2.2 AA) dans le thème réel,
// titres sans contenu, liens internes, texte de la page (analysé ensuite par analyse.py), et à
// 1 440 px le texte à 1 s puis à 6 s (chiffres qui changent après le premier affichage).
import { createRequire } from "node:module";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = "/Users/medaliabidi/Documents/faculte projet/simulateur-salle-marche";
const require = createRequire(join(ROOT, "apps/web/package.json"));
const { chromium } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

const args = process.argv.slice(2);
const out = args[0];
const pagesFile = args[1] && !args[1].startsWith("--") ? args[1] : join(dirname(fileURLToPath(import.meta.url)), "pages.json");
const isStatesPass = args.includes("--etats");
const onlyRoles = (process.env.VISITE_ROLES ?? "").split(",").filter(Boolean);
mkdirSync(out, { recursive: true });
const password = (readFileSync(join(ROOT, ".env"), "utf8").match(/^DEMO_ACCOUNTS_PASSWORD=(.*)$/m) ?? [])[1]?.trim() ?? "";
const BASE = process.env.E2E_BASE_URL ?? "https://localhost:5443";
const EMAILS = {
  trader: "trader@floorlight.test",
  analyste: "analyste@floorlight.test",
  admin: "admin@floorlight.test",
  instructeur: "instructeur@floorlight.test",
  debutant: "debutant@floorlight.test",
};
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const ROLE_ORDER = ["visiteur", "debutant", "trader", "analyste", "instructeur", "admin"];
const PAGES = JSON.parse(readFileSync(pagesFile, "utf8"));
const results = [];
/** Passe des états : chaque écran une fois, avec le premier rôle qui y a accès. */
const statesVisited = new Set();
const browser = await chromium.launch();

async function signIn(page, role) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Adresse e-mail").fill(EMAILS[role]);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.getByRole("navigation", { name: "Navigation principale" }).waitFor({ timeout: 45000 });
}

/** S'exécute dans la page : mesures visibles. */
function measureInPage() {
  const isVisible = (element) => {
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    if (style.visibility === "hidden" || style.display === "none" || box.width <= 1 || box.height <= 1) return false;
    return !element.closest(".sr-only, [aria-hidden='true'], [hidden], details:not([open]) > :not(summary)");
  };
  const small = [];
  for (const element of document.querySelectorAll("body *")) {
    const own = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim() !== "");
    if (!own || !isVisible(element)) continue;
    const size = parseFloat(getComputedStyle(element).fontSize);
    if (size < 12) small.push(`${size}px « ${element.textContent.trim().slice(0, 50)} »`);
  }
  // Un titre dont la section ne contient rien d'autre que lui
  const emptyHeadings = [];
  for (const heading of document.querySelectorAll("main h2, main h3")) {
    if (!isVisible(heading)) continue;
    const container = heading.closest("section, article, [role='region'], li") ?? heading.parentElement;
    const rest = (container?.innerText ?? "").replace(heading.innerText, "").trim();
    const hasMedia = container?.querySelector("canvas, svg:not([aria-hidden='true']), img, table, input, select, button") !== null;
    if (rest.length < 3 && !hasMedia) emptyHeadings.push(heading.innerText.trim().slice(0, 60));
  }
  const links = [...document.querySelectorAll("a[href]")]
    .filter(isVisible)
    .map((a) => ({ href: a.getAttribute("href"), text: (a.innerText || a.getAttribute("aria-label") || "").trim().slice(0, 60) }));
  const unnamedButtons = [...document.querySelectorAll("button")]
    .filter(isVisible)
    .filter((b) => !(b.innerText.trim() || b.getAttribute("aria-label") || b.getAttribute("aria-labelledby") || b.title))
    .length;
  const main = document.querySelector("main") ?? document.body;
  return {
    h1: [...document.querySelectorAll("h1")].map((h) => h.textContent.trim().slice(0, 80)),
    overflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    small: small.slice(0, 12),
    smallCount: small.length,
    emptyHeadings,
    links,
    unnamedButtons,
    theme: document.documentElement.dataset.theme ?? "",
    mainText: main.innerText,
    bodyText: document.body.innerText,
  };
}

async function resolvePath(page, item) {
  if (item.path) return item.path;
  await page.goto(`${BASE}${item.discover.from}`, { timeout: 45000 });
  await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => undefined);
  for (let step = 0; step < 6; step += 1) {
    await page.evaluate(() => window.scrollBy(0, 900));
    await page.waitForTimeout(250);
  }
  const pattern = new RegExp(item.discover.pattern);
  const hrefs = await page.evaluate(() => [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")));
  return hrefs.find((href) => href && pattern.test(href.split("#")[0])) ?? null;
}

async function visit(page, item, role, width, path, state) {
  const current = { name: item.name, role, width, path, state, console: [], failed: [], apiPaths: [], apiRequests: 0, status429: 0 };
  page.__current = current;
  await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
  const started = Date.now();
  try {
    await page.goto(`${BASE}${path}`, { timeout: 45000, waitUntil: "domcontentloaded" });
    const isStability = width === 1440 && !state;
    if (isStability) {
      await page.waitForTimeout(1000);
      current.textAt1s = await page.evaluate(() => (document.querySelector("main") ?? document.body).innerText);
    }
    await page.waitForLoadState("networkidle", { timeout: 25000 }).catch(() => (current.networkIdleTimeout = true));
    current.msToIdle = Date.now() - started;
    current.firstScreenRequests = current.apiRequests;
    if (isStability) {
      const wait = 6000 - (Date.now() - started);
      if (wait > 0) await page.waitForTimeout(wait);
      current.textAt6s = await page.evaluate(() => (document.querySelector("main") ?? document.body).innerText);
    }
    if (state === "chargement") {
      await page.waitForTimeout(1500);
    } else {
      for (let step = 0; step < 10; step += 1) {
        await page.evaluate(() => window.scrollBy(0, 800));
        await page.waitForTimeout(200);
      }
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => undefined);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(700);
    }
    const measured = await page.evaluate(measureInPage);
    current.finalPath = page.url().replace(BASE, "");
    const stem = `${item.name}-${role}-${width}${state ? `-${state}` : ""}`;
    writeFileSync(join(out, "textes", `${stem}.txt`), measured.bodyText);
    if (current.textAt1s !== undefined) {
      writeFileSync(join(out, "textes", `${stem}.1s.txt`), current.textAt1s);
      writeFileSync(join(out, "textes", `${stem}.6s.txt`), current.textAt6s);
      delete current.textAt1s;
      delete current.textAt6s;
    }
    delete measured.mainText;
    delete measured.bodyText;
    Object.assign(current, measured);
    if (!state && width !== 1024) {
      try {
        const axe = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
        current.axe = axe.violations.map((v) => `${v.id} (${v.nodes.length}) ${v.nodes[0]?.target?.join(" ") ?? ""}`.slice(0, 160));
      } catch (error) {
        current.axe = [`axe impossible : ${String(error).slice(0, 120)}`];
      }
    }
    await page.screenshot({ path: join(out, "captures", `${stem}.png`), fullPage: !state && width !== 1024 });
  } catch (error) {
    current.error = String(error).slice(0, 300);
  }
  page.__current = null;
  results.push(current);
  writeFileSync(join(out, isStatesPass ? "etats.json" : "resultats.json"), JSON.stringify(results, null, 1));
}

mkdirSync(join(out, "textes"), { recursive: true });
mkdirSync(join(out, "captures"), { recursive: true });
const roles = ROLE_ORDER.filter((role) => PAGES.some((p) => p.roles.includes(role))).filter((r) => onlyRoles.length === 0 || onlyRoles.includes(r));

for (const role of roles) {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "fr-FR", timezoneId: "Africa/Tunis" });
  const page = await context.newPage();
  page.on("console", (message) => {
    const c = page.__current;
    if (c && ["error", "warning"].includes(message.type())) c.console.push(`${message.type()}: ${message.text().slice(0, 200)}`);
  });
  page.on("pageerror", (error) => page.__current?.console.push(`pageerror: ${String(error).slice(0, 200)}`));
  page.on("response", (response) => {
    const c = page.__current;
    if (!c) return;
    const url = response.url();
    if (url.includes("/api/")) {
      c.apiRequests += 1;
      c.apiPaths.push(`${response.status()} ${url.replace(BASE, "").split("?")[0].slice(0, 100)}`);
      if (response.status() === 429) c.status429 += 1;
      if (response.status() >= 400) c.failed.push(`${response.status()} ${url.replace(BASE, "").slice(0, 120)}`);
    }
  });
  page.on("requestfailed", (request) => {
    const c = page.__current;
    if (c && !request.url().includes("/ws")) c.failed.push(`échec ${request.failure()?.errorText ?? ""} ${request.url().replace(BASE, "").slice(0, 100)}`);
  });
  if (role !== "visiteur") {
    try {
      await signIn(page, role);
    } catch (error) {
      results.push({ role, error: `connexion impossible : ${String(error).slice(0, 200)}`, name: "(connexion)" });
      await context.close();
      continue;
    }
  }
  const items = PAGES.filter((p) => p.roles.includes(role));
  for (const item of items) {
    let path = null;
    try {
      path = await resolvePath(page, item);
    } catch (error) {
      path = null;
    }
    if (path === null) {
      results.push({ name: item.name, role, error: `aucun lien trouvé depuis ${item.discover?.from}` });
      continue;
    }
    if (isStatesPass) {
      if (role !== "trader" && role !== "analyste" && role !== "instructeur" && role !== "admin") continue;
      if (!item.work || item.discover || statesVisited.has(path)) continue;
      statesVisited.add(path);
      // Chargement : les réponses de l'API sont retenues 8 s (hors session)
      const hold = (route) => {
        const url = route.request().url();
        if (/\/auth\/|\/me\b|\/identity\//.test(url)) return route.continue();
        return new Promise((resolve) => setTimeout(resolve, 8000)).then(() => route.continue().catch(() => undefined));
      };
      await page.route("**/api/v1/**", hold);
      await visit(page, item, role, 1440, path, "chargement");
      await page.unroute("**/api/v1/**", hold);
      await page.goto("about:blank");
      // Erreur : réponse 503 simulée pour tout sauf la session
      const fail = (route) => {
        const url = route.request().url();
        if (/\/auth\/|\/me\b|\/identity\//.test(url)) return route.continue();
        return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ code: "SERVICE_UNAVAILABLE", message: "Service momentanément indisponible" }) });
      };
      await page.route("**/api/v1/**", fail);
      await visit(page, item, role, 1440, path, "erreur");
      await page.unroute("**/api/v1/**", fail);
      continue;
    }
    const widths = item.work ? [1440, 1024, 390] : [1440, 390];
    for (const width of widths) await visit(page, item, role, width, path, null);
  }
  await context.close();
}
await browser.close();
console.log(`visites : ${results.length} ; erreurs : ${results.filter((r) => r.error).length}`);
