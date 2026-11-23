// Captures et mots visibles de l'en-tête et des pages de l'Intelligence Lab (EXT-236-R2), sur la plateforme réelle.
// Usage : node docs/captures/design/ext236r2-captures.mjs <dossier> "rôle:chemin|rôle:chemin" (rôles : trader, analyste, admin, debutant).
// Mot de passe des comptes de démonstration lu dans .env, jamais affiché. SHOTS_BASE : une autre
// adresse (serveur de développement) ; SHOTS_WIDTHS : d'autres largeurs. Deux mesures : celle de la
// demande (« words », « prose ») et la mesure corrigée, sans le contenu d'un volet <details> fermé.
import { createRequire } from "node:module";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const ROOT = "/Users/medaliabidi/Documents/faculte projet/simulateur-salle-marche";
const require = createRequire(join(ROOT, "apps/web/package.json"));
const { chromium } = require("@playwright/test");
const [out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const password = (readFileSync(join(ROOT, ".env"), "utf8").match(/^DEMO_ACCOUNTS_PASSWORD=(.*)$/m) ?? [])[1]?.trim() ?? "";
const BASE = process.env.SHOTS_BASE ?? "https://localhost:5443";
const WIDTHS = (process.env.SHOTS_WIDTHS ?? "1440,1024,768,390").split(",").map(Number);
const EMAILS = { trader: "trader@floorlight.test", analyste: "analyste@floorlight.test", admin: "admin@floorlight.test", debutant: "debutant@floorlight.test", instructeur: "instructeur@floorlight.test" };
// Deuxième argument : les pages à capturer, « rôle:chemin » séparés par « | »
const PAGES = (process.argv[3] ?? "trader:/strategies").split("|").map((entry) => {
  const [role, ...rest] = entry.split(":");
  return { role, email: EMAILS[role], path: rest.join(":") };
});
// SHOTS_VIEWPORT=1 : la seule partie visible de l'écran (l'en-tête), sans faire défiler la page
const isViewportOnly = process.env.SHOTS_VIEWPORT === "1";
const report = { console: [], words: [], overflow: [], small: [] };
const browser = await chromium.launch();
async function visibleWords(page) {
  return page.evaluate(() => {
    const main = document.querySelector("main") ?? document.body;
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    let count = 0; let prose = 0; let shownCount = 0; let shownProse = 0;
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const element = node.parentElement;
      if (element === null) continue;
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      const hidden = style.visibility === "hidden" || style.display === "none" || box.width <= 1 || box.height <= 1 || element.closest("[aria-hidden='true'], .sr-only, [hidden]") !== null;
      if (hidden) continue;
      const words = (node.textContent ?? "").split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
      const proseWords = words.filter((word) => /\p{Ll}.*\p{Ll}/u.test(word)).length;
      count += words.length;
      prose += proseWords;
      // Mesure corrigée : le contenu d'un volet <details> fermé ne se voit pas (seul son titre compte)
      const closed = element.closest("details:not([open])");
      const isInClosedFold = closed !== null && closed.querySelector(":scope > summary")?.contains(element) !== true;
      if (!isInClosedFold) { shownCount += words.length; shownProse += proseWords; }
    }
    return { words: count, prose, shownWords: shownCount, shownProse };
  });
}
for (const item of PAGES) {
  for (const width of WIDTHS) {
    const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width, height: width < 500 ? 844 : 900 }, locale: "fr-FR" });
    const page = await context.newPage();
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) report.console.push({ url: page.url(), width, text: message.text().slice(0, 300) });
    });
    page.on("pageerror", (error) => report.console.push({ url: page.url(), width, text: String(error).slice(0, 300) }));
    await page.goto(`${BASE}/login`);
    await page.getByLabel("Adresse e-mail").fill(item.email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await page.waitForURL(/dashboard/, { timeout: 30000 });
    const path = item.path;
    await page.goto(`${BASE}${path}`);
    await page.waitForLoadState("networkidle").catch(() => undefined);
    // La page défile elle-même : une molette au-dessus d'une liste qui défile dans son cadre ferait défiler la liste
    if (!isViewportOnly) {
      for (let step = 0; step < 16; step += 1) { await page.evaluate(() => window.scrollBy(0, 700)); await page.waitForTimeout(250); }
      await page.waitForLoadState("networkidle").catch(() => undefined);
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    await page.waitForTimeout(1500);
    // Textes visibles de moins de 12 px dans l'en-tête et la page (aucun texte utile sous 12 px)
    const small = await page.evaluate(() => {
      const found = [];
      for (const element of document.querySelectorAll("header *, main *")) {
        const own = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim() !== "");
        if (!own) continue;
        const style = getComputedStyle(element);
        const box = element.getBoundingClientRect();
        if (box.width <= 1 || element.closest("[aria-hidden='true'], .sr-only") !== null) continue;
        if (parseFloat(style.fontSize) < 12) found.push(`${element.textContent.trim().slice(0, 30)} (${style.fontSize})`);
      }
      return found.slice(0, 10);
    });
    if (small.length > 0) report.small.push({ url: page.url(), width, small });
    const name = `${item.role}${path.replaceAll("/", "-").replace(/[?=&]/g, "-").slice(0, 60)}`;
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 0) report.overflow.push({ name, width, overflow });
    await page.screenshot({ path: join(out, `${name}-${width}.png`), fullPage: !isViewportOnly });
    if (width === 1440) report.words.push({ page: name, words: await visibleWords(page) });
    await context.close();
  }
}
await browser.close();
writeFileSync(join(out, "mesures.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report));
