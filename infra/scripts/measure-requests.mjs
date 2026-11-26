// Requêtes par écran, sur la plateforme réelle (NFR-01, ADR-094) : au premier chargement (premier
// écran, puis page entière après défilement) et en navigation par le menu. Ne compte que ce qui
// part sur le réseau (le cache du navigateur à part), avec ou sans jeton, les doublons et les 429.
//   task requests:measure -- <sortie.jsonl> <trader|formateur|analyste|admin> [chemins,séparés]
// Sans chemins : toutes les entrées de la barre latérale du rôle. Le mot de passe des comptes de
// démonstration est lu dans l'environnement (DEMO_ACCOUNTS_PASSWORD), jamais affiché. VIEWPORT=390x844
// mesure le premier écran d'un téléphone (1 440 × 900 par défaut).
import { appendFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(join(ROOT, "apps/web/package.json"));
const { chromium } = require("@playwright/test");

const ACCOUNTS = {
  trader: "trader@floorlight.test",
  formateur: "instructeur@floorlight.test",
  analyste: "analyste@floorlight.test",
  admin: "admin@floorlight.test",
};
const BASE = process.env.BASE ?? "https://localhost:5443";
/** Une pause entre deux mesures : le seau du compte se remplit, une mesure ne gêne pas la suivante. */
const PAUSE_MS = Number(process.env.PAUSE_MS ?? 2500);
const [viewportWidth, viewportHeight] = (process.env.VIEWPORT ?? "1440x900")
  .split("x")
  .map(Number);
const [output, role, pathList] = process.argv.slice(2);
const password = process.env.DEMO_ACCOUNTS_PASSWORD;
if (output === undefined || ACCOUNTS[role] === undefined || !password) {
  throw new Error(
    "Usage : <sortie.jsonl> <trader|formateur|analyste|admin> [chemins], avec DEMO_ACCOUNTS_PASSWORD",
  );
}

const browser = await chromium.launch();
const context = await browser.newContext({
  ignoreHTTPSErrors: true,
  viewport: { width: viewportWidth, height: viewportHeight },
  locale: "fr-FR",
});
const page = await context.newPage();

// Le protocole de Chrome : ce qui part vraiment sur le réseau (pas le cache), avec ou sans jeton
const cdp = await context.newCDPSession(page);
await cdp.send("Network.enable");
let recording = null;
const byId = new Map();
cdp.on("Network.requestWillBeSent", (event) => {
  const url = new URL(event.request.url);
  if (
    recording === null ||
    !url.pathname.startsWith("/api/") ||
    byId.has(event.requestId)
  )
    return;
  const entry = {
    method: event.request.method,
    path: url.pathname + url.search,
    isAuthenticated:
      "Authorization" in event.request.headers ||
      "authorization" in event.request.headers,
    isCached: false,
    status: 0,
  };
  byId.set(event.requestId, entry);
  recording.push(entry);
});
cdp.on("Network.requestServedFromCache", (event) => {
  const entry = byId.get(event.requestId);
  if (entry) entry.isCached = true;
});
cdp.on("Network.responseReceived", (event) => {
  const entry = byId.get(event.requestId);
  if (!entry) return;
  entry.status = event.response.status;
  if (event.response.fromDiskCache || event.response.fromServiceWorker)
    entry.isCached = true;
});

async function measure(label, action) {
  recording = [];
  await action();
  // Un clic dans le menu rend la main avant la première requête
  await page.waitForTimeout(500);
  await page.waitForLoadState("networkidle").catch(() => {});
  const firstView = recording.filter(
    (entry) => !entry.isCached && entry.isAuthenticated,
  ).length;
  // Un widget qui se charge en défilant compte aussi : on descend jusqu'en bas
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  const requests = recording.filter((entry) => !entry.isCached);
  recording = null;
  const authenticated = requests.filter((entry) => entry.isAuthenticated);
  const counts = new Map();
  for (const entry of authenticated) {
    const key = `${entry.method} ${entry.path}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const duplicates = [...counts]
    .filter(([, count]) => count > 1)
    .map(([key, count]) => `${count}× ${key}`);
  const result = {
    role,
    label,
    firstView,
    authenticated: authenticated.length,
    anonymous: requests.length - authenticated.length,
    tooMany: requests.filter((entry) => entry.status === 429).length,
    errors: requests.filter((entry) => entry.status >= 500).length,
    duplicates,
    paths: authenticated.map((entry) => `${entry.method} ${entry.path}`),
    anonymousPaths: requests
      .filter((entry) => !entry.isAuthenticated)
      .map((entry) => entry.path),
  };
  appendFileSync(output, JSON.stringify(result) + "\n");
  console.log(
    `${role} ${label} premier-écran=${firstView} page-entière=${result.authenticated} sans-jeton=${result.anonymous} doublons=${duplicates.length} 429=${result.tooMany}`,
  );
  await page.waitForTimeout(PAUSE_MS);
  return result;
}

// Connexion : comptée à part, c'est le premier chargement du tableau de bord
await page.goto(`${BASE}/login`);
await page.getByLabel("Adresse e-mail").fill(ACCOUNTS[role]);
await page.getByLabel("Mot de passe", { exact: true }).fill(password);
await measure("connexion → /dashboard", async () => {
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page
    .getByRole("navigation", { name: "Navigation principale" })
    .waitFor({ timeout: 30000 });
});

const navigation = page.getByRole("navigation", {
  name: "Navigation principale",
});
const paths =
  pathList?.split(",") ??
  (await navigation
    .locator("[data-sidebar-menu] a")
    .evaluateAll((links) => links.map((link) => new URL(link.href).pathname)));

for (const path of paths) {
  await measure(`premier chargement ${path}`, () =>
    page.goto(`${BASE}${path}`),
  );
}
// Navigation : depuis le tableau de bord, un clic dans le menu
await page.goto(`${BASE}/dashboard`);
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(PAUSE_MS);
for (const path of paths) {
  await measure(`navigation ${path}`, () =>
    navigation.locator(`[data-sidebar-menu] a[href="${path}"]`).first().click(),
  );
}
await browser.close();
