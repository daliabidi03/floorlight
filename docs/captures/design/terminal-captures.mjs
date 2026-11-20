// Captures et mots visibles des écrans de l'application (EXT-194, EXT-209), sur la plateforme réelle.
// Usage, depuis apps/web : node ../../docs/captures/design/terminal-captures.mjs <dossier> [dashboards|modules|all]
// Mot de passe des comptes de démonstration lu dans .env, jamais affiché. Deux mesures par page :
// « words », tout mot visible (nombres et symboles compris) ; « prose », les mots d'au moins deux
// minuscules. Chaque page est d'abord parcourue jusqu'en bas : les cartes montées au défilement comptent.
import { createRequire } from "node:module";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const ROOT = "/Users/medaliabidi/Documents/faculte projet/simulateur-salle-marche";
const require = createRequire(join(ROOT, "apps/web/package.json"));
const { chromium } = require("@playwright/test");
const [out, scope = "all"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const password = (readFileSync(join(ROOT, ".env"), "utf8").match(/^DEMO_ACCOUNTS_PASSWORD=(.*)$/m) ?? [])[1]?.trim() ?? "";
const BASE = process.env.SHOTS_BASE ?? "https://localhost:5443";
const ROLES = { trader: "trader@floorlight.test", instructeur: "instructeur@floorlight.test", analyste: "analyste@floorlight.test", admin: "admin@floorlight.test" };
const DASHBOARD_WIDTHS = [1440, 1024, 768, 390];
const MODULES = {
  trader: ["/markets", "/trade", "/portfolios", "/transactions", "/strategies", "/ai-agent", "/my-analyses", "/structuring", "/academy", "/game-room", "/arena"],
  instructeur: ["/academy/learners"],
  analyste: ["/stress-testing", "/stress-testing/published", "/actuarial"],
  admin: ["/admin/users", "/admin/supervision", "/admin/audit-log"],
};
const report = { console: [], words: [], overflow: [] };
const browser = await chromium.launch();
/** Les mots visibles du contenu principal : texte rendu, ni caché, ni lu seulement par un lecteur d'écran. */
async function visibleWords(page) {
  return page.evaluate(() => {
    const main = document.querySelector("main") ?? document.body;
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    let count = 0;
    let prose = 0;
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const element = node.parentElement;
      if (element === null) continue;
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      const hidden = style.visibility === "hidden" || style.display === "none" || box.width <= 1 || box.height <= 1 || element.closest("[aria-hidden='true'], .sr-only, [hidden]") !== null;
      if (hidden) continue;
      const words = (node.textContent ?? "").split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
      count += words.length;
      // La prose : au moins deux minuscules, ni symbole boursier, ni nombre
      prose += words.filter((word) => /\p{Ll}.*\p{Ll}/u.test(word)).length;
    }
    return { words: count, prose };
  });
}
async function signedIn(width, email) {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width, height: width < 500 ? 844 : 900 }, locale: "fr-FR" });
  const page = await context.newPage();
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) report.console.push({ url: page.url(), width, type: message.type(), text: message.text().slice(0, 300) });
  });
  page.on("pageerror", (error) => report.console.push({ url: page.url(), width, type: "pageerror", text: String(error).slice(0, 300) }));
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/dashboard/, { timeout: 30000 });
  return { context, page };
}
async function shoot(page, name, width) {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  // Les cartes montées au défilement : on descend jusqu'en bas, puis on remonte
  for (let step = 0; step < 12; step += 1) {
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(250);
  }
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 0) report.overflow.push({ name, width, overflow });
  await page.screenshot({ path: join(out, `${name}-${width}.png`), fullPage: true });
}
for (const [role, email] of Object.entries(ROLES)) {
  if (scope !== "modules") {
    for (const width of DASHBOARD_WIDTHS) {
      const { context, page } = await signedIn(width, email);
      await page.goto(`${BASE}/dashboard`);
      await shoot(page, `tableau-de-bord-${role}`, width);
      if (width === 1440) report.words.push({ page: `/dashboard (${role})`, words: await visibleWords(page) });
      await context.close();
    }
  }
  if (scope !== "dashboards") {
    for (const width of [1440, 390]) {
      const { context, page } = await signedIn(width, email);
      for (const path of MODULES[role]) {
        await page.goto(`${BASE}${path}`);
        await shoot(page, `${role}${path.replaceAll("/", "-")}`, width);
        if (width === 1440) report.words.push({ page: `${path} (${role})`, words: await visibleWords(page) });
      }
      await context.close();
    }
  }
}
await browser.close();
writeFileSync(join(out, "mesures.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ console: report.console.length, overflow: report.overflow, words: report.words }));
