// Charge réaliste sur la plateforme réelle (EXT-241, partie C) : des sessions simultanées qui ouvrent
// leurs écrans de travail pendant une durée donnée, comme une classe connectée en même temps.
//   task load:sessions -- <sortie.json> [secondes=300] [sessions=30]
// Chaque session se connecte avec son propre compte (le quota du gateway est par utilisateur) :
// trader, débutant, concurrents et clients synthétiques pour les traders ; analyste et formateur
// partagent leur compte de démonstration à trois sessions chacun. Chaque écran rejoue les requêtes
// que le navigateur envoie à son ouverture (infra/scripts/load-pages.json, relevées par la visite de
// la partie A), six à la fois comme un navigateur, puis la session attend 3 à 6 s avant l'écran
// suivant. Les logos partent sans jeton, une seule fois par session (cache du navigateur).
// Rend, par route : nombre, p50, p95, max, et les réponses 429, 5xx et 504. Le mot de passe des
// comptes de démonstration est lu dans l'environnement (DEMO_ACCOUNTS_PASSWORD), jamais affiché.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? "https://localhost:5443";
const PARALLEL_PER_PAGE = 6;
const THINK_MIN_MS = 3000;
const THINK_SPREAD_MS = 3000;
const LOGIN_SPACING_MS = 400;
const PERCENT = 100;
const [output, secondsText = "300", sessionsText = "30"] = process.argv.slice(2);
const password = process.env.DEMO_ACCOUNTS_PASSWORD;
if (output === undefined || !password) {
  throw new Error("Usage : <sortie.json> [secondes] [sessions], avec DEMO_ACCOUNTS_PASSWORD");
}
const durationMs = Number(secondsText) * 1000;
const sessionCount = Number(sessionsText);
const PAGES = JSON.parse(readFileSync(join(HERE, "load-pages.json"), "utf8"));

/** Comptes des sessions : un trader par compte ; analyste et formateur, trois sessions chacun. */
function accounts(count) {
  const shared = [
    ...Array.from({ length: 3 }, () => ({ role: "analyste", email: "analyste@floorlight.test" })),
    ...Array.from({ length: 3 }, () => ({ role: "formateur", email: "instructeur@floorlight.test" })),
  ];
  const named = ["trader", "debutant", "concurrent1", "concurrent2", "concurrent3"].map(
    (name) => ({ role: "trader", email: `${name}@floorlight.test` }),
  );
  const traders = count - shared.length;
  const synthetic = Array.from({ length: Math.max(0, traders - named.length) }, (_, index) => ({
    role: "trader",
    email: `demo-c1-${String(index + 1).padStart(3, "0")}@clients.floorlight.test`,
  }));
  return [...named.slice(0, traders), ...synthetic, ...shared].slice(0, count);
}

/** Une route sans ses identifiants : /api/v1/portfolios/{id}/risk, /api/v1/ai/market-signals/{s}. */
function routeOf(path) {
  return path
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "{id}")
    .replace(/(\/logos\/)[^/]+$/, "$1{s}")
    .replace(/(\/(instruments|market-signals|quotes|candles|fundamentals|news-sentiment)\/)[A-Z0-9.^=-]+/g, "$1{s}");
}

const samples = new Map();
function record(route, status, ms) {
  const entry = samples.get(route) ?? { times: [], statuses: {} };
  entry.times.push(ms);
  entry.statuses[status] = (entry.statuses[status] ?? 0) + 1;
  samples.set(route, entry);
}

async function call(method, path, token, body) {
  const started = performance.now();
  let status = 0;
  try {
    const response = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    status = response.status;
    // Le corps est lu une seule fois, et rendu en texte à qui en a besoin
    const text = await response.text();
    return { status, text };
  } catch {
    return { status, text: null };
  } finally {
    record(`${method} ${routeOf(path)}`, status, performance.now() - started);
  }
}

async function signIn(account) {
  const { status, text } = await call("POST", "/api/v1/auth/login", null, {
    email: account.email,
    password,
  });
  if (status !== 200 || text === null) return null;
  return parsed(text)?.accessToken ?? null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function parsed(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Les portefeuilles de la session remplacent ceux du compte relevé ; sans portefeuille, l'appel saute. */
function ownPath(session, path) {
  const mine = PAGES.portfolioIds ?? [];
  let result = path;
  for (const [index, id] of mine.entries()) {
    if (!result.includes(id)) continue;
    const own = session.portfolios[index % Math.max(1, session.portfolios.length)];
    if (own === undefined) return null;
    result = result.replaceAll(id, own);
  }
  return result;
}

async function portfoliosOf(token) {
  const { status, text } = await call("GET", "/api/v1/portfolios", token);
  if (status !== 200 || text === null) return [];
  const body = parsed(text) ?? [];
  const list = Array.isArray(body) ? body : (body.portfolios ?? body.items ?? []);
  return list.map((portfolio) => portfolio.id).filter((id) => typeof id === "string");
}

async function openPage(session, page) {
  const queue = page.paths.map((path) => ownPath(session, path)).filter((path) => path !== null);
  const workers = Array.from({ length: PARALLEL_PER_PAGE }, async () => {
    for (let path = queue.shift(); path !== undefined; path = queue.shift()) {
      const isLogo = path.startsWith("/logos/") || path.includes("/public/logos/");
      if (isLogo && session.logos.has(path)) continue;
      if (isLogo) session.logos.add(path);
      await call("GET", path, isLogo ? null : session.token);
    }
  });
  await Promise.all(workers);
}

async function runSession(session, until) {
  const pages = PAGES.roles[session.role] ?? [];
  let index = Math.floor(Math.random() * pages.length);
  while (Date.now() < until && pages.length > 0) {
    await openPage(session, pages[index % pages.length]);
    index += 1;
    await sleep(THINK_MIN_MS + Math.random() * THINK_SPREAD_MS);
  }
}

const sessions = [];
for (const account of accounts(sessionCount)) {
  const token = await signIn(account);
  if (token === null) {
    console.error(`connexion refusée : ${account.email}`);
  } else {
    const portfolios = account.role === "trader" ? await portfoliosOf(token) : [];
    sessions.push({ ...account, token, portfolios, logos: new Set() });
  }
  await sleep(LOGIN_SPACING_MS);
}
const startedAt = new Date();
const until = Date.now() + durationMs;
await Promise.all(sessions.map((session) => runSession(session, until)));

function percentile(sorted, ratio) {
  return sorted.length === 0 ? 0 : sorted[Math.min(sorted.length - 1, Math.ceil(ratio * sorted.length) - 1)];
}
const routes = [...samples.entries()]
  .map(([route, { times, statuses }]) => {
    const sorted = [...times].sort((a, b) => a - b);
    return {
      route,
      count: sorted.length,
      p50: Math.round(percentile(sorted, 0.5)),
      p95: Math.round(percentile(sorted, 0.95)),
      max: Math.round(sorted.at(-1) ?? 0),
      statuses,
    };
  })
  .sort((a, b) => b.p95 - a.p95);
const all = routes.reduce(
  (total, route) => {
    for (const [status, count] of Object.entries(route.statuses)) {
      total.requests += count;
      if (status === "429") total.tooMany += count;
      if (status === "504") total.timeouts += count;
      if (Number(status) >= 500 || status === "0") total.errors += count;
    }
    return total;
  },
  { requests: 0, tooMany: 0, timeouts: 0, errors: 0 },
);
const summary = {
  startedAt: startedAt.toISOString(),
  endedAt: new Date().toISOString(),
  sessions: sessions.length,
  roles: sessions.reduce((count, s) => ({ ...count, [s.role]: (count[s.role] ?? 0) + 1 }), {}),
  ...all,
  routesOver1s: routes.filter((route) => route.p95 >= 1000).map((route) => route.route),
  slowestP95: routes[0]?.p95 ?? 0,
  errorShare: all.requests === 0 ? 0 : Math.round((all.errors / all.requests) * PERCENT * 100) / 100,
  routes,
};
writeFileSync(output, JSON.stringify(summary, null, 1));
console.log(
  `sessions ${String(summary.sessions)} · requêtes ${String(all.requests)} · 429 ${String(all.tooMany)} · 504 ${String(all.timeouts)} · 5xx ${String(all.errors)} · routes p95 ≥ 1 s : ${String(summary.routesOver1s.length)} (pire p95 ${String(summary.slowestP95)} ms)`,
);
