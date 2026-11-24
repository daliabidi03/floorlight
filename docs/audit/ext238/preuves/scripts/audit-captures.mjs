// Captures d'audit EXT-238 : chaque page, son rôle, quatre largeurs, sur la plateforme réelle.
// Usage : node audit-captures.mjs <dossier> <pages.json>
// pages.json : [{ "role": "trader", "name": "dashboard", "path": "/dashboard" }, …] ; rôle « visiteur »
// sans connexion. Mot de passe des comptes de démonstration lu dans .env, jamais affiché.
// Relevés par page et largeur : URL finale, titre h1, débordement horizontal, textes visibles sous
// 12 px, erreurs et avertissements de la console, requêtes API (nombre, en échec, 429), temps
// jusqu'au réseau calme, phrases d'état vide, badges « Simulé », capture pleine page.
import { createRequire } from "node:module";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = "/Users/medaliabidi/Documents/faculte projet/simulateur-salle-marche";
const require = createRequire(join(ROOT, "apps/web/package.json"));
const { chromium } = require("@playwright/test");
const [out, pagesFile] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const password = (readFileSync(join(ROOT, ".env"), "utf8").match(/^DEMO_ACCOUNTS_PASSWORD=(.*)$/m) ?? [])[1]?.trim() ?? "";
const BASE = "https://localhost:5443";
const WIDTHS = (process.env.SHOTS_WIDTHS ?? "1440,1024,768,390").split(",").map(Number);
const EMAILS = {
  trader: "trader@floorlight.test",
  analyste: "analyste@floorlight.test",
  admin: "admin@floorlight.test",
  instructeur: "instructeur@floorlight.test",
  debutant: "debutant@floorlight.test",
};
const PAGES = JSON.parse(readFileSync(pagesFile, "utf8"));
const EMPTY_PATTERNS = /Aucun[e]? |Pas encore|aucune donnée|Rien à afficher|Demandé mais sans donnée|Non calculé|vide pour l'instant/i;
const ERROR_PATTERNS = /Impossible de|Une erreur|Erreur inattendue|n'a pas pu|Réessayer|Service indisponible|Accès refusé|pas accès/i;
const results = [];
const browser = await chromium.launch();

async function signIn(page, role) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Adresse e-mail").fill(EMAILS[role]);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/dashboard/, { timeout: 30000 });
}

async function measure(page) {
  return page.evaluate(() => {
    const small = [];
    for (const element of document.querySelectorAll("body *")) {
      const own = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim() !== "");
      if (!own) continue;
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      if (style.visibility === "hidden" || style.display === "none" || box.width <= 1 || box.height <= 1) continue;
      if (element.closest(".sr-only, [aria-hidden='true'], [hidden], details:not([open]) > :not(summary)")) continue;
      const size = parseFloat(style.fontSize);
      if (size < 12) small.push({ size, text: element.textContent.trim().slice(0, 40) });
    }
    const headings = [...document.querySelectorAll("h1, h2, h3")].map((h) => `${h.tagName}:${h.textContent.trim().slice(0, 50)}`);
    const main = document.querySelector("main") ?? document.body;
    return {
      h1: [...document.querySelectorAll("h1")].map((h) => h.textContent.trim().slice(0, 80)),
      headingCount: headings.length,
      firstHeadings: headings.slice(0, 12),
      overflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      height: document.documentElement.scrollHeight,
      small: small.slice(0, 8),
      smallCount: small.length,
      mainText: main.innerText.slice(0, 20000),
      simulatedBadges: [...document.querySelectorAll("body *")].filter((e) => /^(Simulé|Synthétique|Démo|Démonstration)$/.test(e.textContent.trim())).length,
      buttons: [...main.querySelectorAll("button:not([disabled])")].length,
      disabledButtons: [...main.querySelectorAll("button[disabled], button[aria-disabled='true']")].map((b) => b.textContent.trim().slice(0, 40)).slice(0, 10),
    };
  });
}

const groups = new Map();
for (const item of PAGES) {
  const list = groups.get(item.role) ?? [];
  list.push(item);
  groups.set(item.role, list);
}

for (const width of WIDTHS) {
  for (const [role, items] of groups) {
    const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: { width, height: width < 500 ? 844 : 900 },
      locale: "fr-FR",
      timezoneId: "Europe/Paris",
    });
    const page = await context.newPage();
    let current = null;
    page.on("console", (message) => {
      if (current && ["error", "warning"].includes(message.type())) current.console.push(`${message.type()}: ${message.text().slice(0, 200)}`);
    });
    page.on("pageerror", (error) => current && current.console.push(`pageerror: ${String(error).slice(0, 200)}`));
    page.on("response", (response) => {
      if (!current) return;
      const url = response.url();
      if (url.includes("/api/")) {
        current.apiRequests += 1;
        if (response.status() === 429) current.status429 += 1;
        if (response.status() >= 400) current.failed.push(`${response.status()} ${url.replace(BASE, "").slice(0, 120)}`);
      }
    });
    page.on("requestfailed", (request) => {
      if (current && !request.url().includes("/ws")) current.failed.push(`échec ${request.failure()?.errorText ?? ""} ${request.url().replace(BASE, "").slice(0, 100)}`);
    });
    if (role !== "visiteur") {
      try {
        await signIn(page, role);
      } catch (error) {
        results.push({ role, width, error: `connexion impossible : ${String(error).slice(0, 200)}`, name: "(connexion)", path: "/login" });
        await context.close();
        continue;
      }
    }
    for (const item of items) {
      current = { ...item, width, console: [], failed: [], apiRequests: 0, status429: 0 };
      const started = Date.now();
      try {
        await page.goto(`${BASE}${item.path}`, { timeout: 45000 });
        await page.waitForLoadState("networkidle", { timeout: 25000 }).catch(() => (current.networkIdleTimeout = true));
        current.msToIdle = Date.now() - started;
        current.firstScreenRequests = current.apiRequests;
        for (let step = 0; step < 10; step += 1) {
          await page.evaluate(() => window.scrollBy(0, 800));
          await page.waitForTimeout(200);
        }
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => undefined);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(700);
        const measured = await measure(page);
        current.finalPath = page.url().replace(BASE, "");
        Object.assign(current, measured);
        current.emptyHints = (measured.mainText.match(new RegExp(EMPTY_PATTERNS.source, "gi")) ?? []).length;
        current.errorHints = (measured.mainText.match(new RegExp(ERROR_PATTERNS.source, "gi")) ?? []).slice(0, 5);
        current.words = measured.mainText.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
        delete current.mainText;
        writeFileSync(join(out, `${item.name}-${role}-${width}.txt`), measured.mainText);
        await page.screenshot({ path: join(out, `${item.name}-${role}-${width}.png`), fullPage: true });
      } catch (error) {
        current.error = String(error).slice(0, 300);
      }
      results.push(current);
      current = null;
      writeFileSync(join(out, "results.json"), JSON.stringify(results, null, 1));
    }
    await context.close();
  }
}
await browser.close();
console.log(`pages × largeurs : ${results.length} ; erreurs : ${results.filter((r) => r.error).length}`);
