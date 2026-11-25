// Relève les requêtes que le navigateur envoie à l'ouverture de chaque écran de travail, pour le test
// de charge (load-sessions.mjs) : méthode GET seulement, chemin et paramètres, avec ou sans jeton.
//   node infra/scripts/record-load-pages.mjs  → écrit infra/scripts/load-pages.json
// Le mot de passe des comptes de démonstration est lu dans .env, jamais affiché.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(join(ROOT, "apps/web/package.json"));
const { chromium } = require("@playwright/test");
const BASE = process.env.BASE ?? "https://localhost:5443";
const password = (readFileSync(join(ROOT, ".env"), "utf8").match(/^DEMO_ACCOUNTS_PASSWORD=(.*)$/m) ?? [])[1]?.trim();
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
/** Les écrans de la demande : tableau de bord, Marchés, une fiche, Trader, Portefeuilles, Stratégies, Arène. */
const ROLES = {
  trader: {
    email: "trader@floorlight.test",
    pages: ["/dashboard", "/markets", "/markets/KO", "/trade?symbol=KO", "/portfolios", "/strategies", "/arena"],
  },
  analyste: {
    email: "analyste@floorlight.test",
    pages: ["/dashboard", "/markets", "/markets/KO", "/strategies", "/stress-testing", "/my-analyses"],
  },
  formateur: {
    email: "instructeur@floorlight.test",
    pages: ["/dashboard", "/markets", "/markets/KO", "/arena", "/academy", "/academy/learners"],
  },
};

const browser = await chromium.launch();
const result = { recordedAt: new Date().toISOString(), portfolioIds: [], roles: {} };
for (const [role, { email, pages }] of Object.entries(ROLES)) {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password ?? "");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.getByRole("navigation", { name: "Navigation principale" }).waitFor({ timeout: 45000 });
  await page.waitForLoadState("networkidle");
  result.roles[role] = [];
  for (const path of pages) {
    const paths = [];
    const listener = (request) => {
      const url = new URL(request.url());
      // Les logos aussi (/logos/, sans jeton, AUD-11) : ils font partie de la charge d'un écran
      const isApi = url.pathname.startsWith("/api/") && !url.pathname.startsWith("/api/v1/auth/");
      if ((isApi || url.pathname.startsWith("/logos/")) && request.method() === "GET") {
        paths.push(`${url.pathname}${url.search}`);
      }
    };
    // Navigation par le menu de l'application : le cadre est déjà là, comme pour un utilisateur. On
    // part d'un autre écran (Notifications), sinon le tableau de bord, ouvert à la connexion, ne
    // relirait rien
    const go = (target) =>
      page.evaluate((to) => {
        window.history.pushState({}, "", to);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }, target);
    await go("/notifications");
    await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => undefined);
    page.on("request", listener);
    await go(path);
    await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => undefined);
    for (let step = 0; step < 6; step += 1) {
      await page.evaluate(() => window.scrollBy(0, 900));
      await page.waitForTimeout(250);
    }
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => undefined);
    page.off("request", listener);
    result.roles[role].push({ page: path, paths: [...new Set(paths)] });
  }
  await context.close();
}
await browser.close();
// Les identifiants de portefeuille du trader relevé sont remplacés par ceux de chaque session
const ownIds = new Set();
for (const pages of [result.roles.trader]) {
  for (const entry of pages) {
    for (const path of entry.paths) {
      for (const id of path.match(UUID) ?? []) {
        if (path.startsWith("/api/v1/portfolios/") && !ownIds.has(id)) ownIds.add(id);
      }
    }
  }
}
result.portfolioIds = [...ownIds];
writeFileSync(join(ROOT, "infra/scripts/load-pages.json"), `${JSON.stringify(result, null, 1)}\n`);
console.log(
  Object.entries(result.roles)
    .map(([role, pages]) => `${role} : ${pages.map((p) => `${p.page} ${String(p.paths.length)}`).join(", ")}`)
    .join("\n"),
);
