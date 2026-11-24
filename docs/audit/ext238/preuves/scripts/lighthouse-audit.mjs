// Mesure Lighthouse d'une page de l'application connectée, sur téléphone (série du 14/11/2026,
// EXT-110 et EXT-112) : `task lighthouse:session -- /dashboard`.
//
// Même méthode que lighthouse.mjs (ADR-030 : version figée, Chromium de Playwright, médiane de
// trois passages), avec une session : un Chromium se connecte par l'écran de connexion (cookie de
// renouvellement et repère de session), puis Lighthouse mesure dans ce même navigateur, sans
// effacer ce qu'il garde (--disable-storage-reset), avec son émulation de téléphone habituelle.
// Le mot de passe est lu dans l'environnement, jamais affiché.
import { execFileSync, spawn } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const LIGHTHOUSE = "lighthouse@13.5.0";
const ORIGIN = process.env.LIGHTHOUSE_ORIGIN ?? "https://localhost:5443";
const PATH = process.argv[2] ?? "/dashboard";
const ACCOUNT = process.env.LIGHTHOUSE_ACCOUNT ?? "trader@floorlight.test";
const PASSWORD = process.env.DEMO_ACCOUNTS_PASSWORD ?? "";
const MINIMUM_PERFORMANCE = 0.9;
const MAXIMUM_LAYOUT_SHIFT = 0.1;
const RUNS = 3;

const here = dirname(fileURLToPath(import.meta.url));
const root = "/Users/medaliabidi/Documents/faculte projet/simulateur-salle-marche";
const requireFromWeb = createRequire(join(root, "apps", "web", "package.json"));
const { chromium } = requireFromWeb("@playwright/test");
const folder =
  process.env.LIGHTHOUSE_FOLDER ?? join(here, "serie-107", "lighthouse");
mkdirSync(folder, { recursive: true });
const name = PATH.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
const report = join(folder, `lighthouse-${name}-mobile`);

if (PASSWORD === "") {
  throw new Error("DEMO_ACCOUNTS_PASSWORD manque (lu dans .env par la tâche)");
}

// La connexion se fait dans un profil temporaire, enregistré sur le disque à la fermeture. Puis
// un Chromium lancé ici, sans Playwright, rouvre ce profil avec un port de débogage : Lighthouse
// s'y branche (--port) et ouvre ses onglets dans la session. (Un navigateur piloté par Playwright
// ferme ces onglets ; un Chromium lancé par Lighthouse prend un profil neuf.)
const profile = mkdtempSync(join(tmpdir(), "lighthouse-profil-"));
const context = await chromium.launchPersistentContext(profile, {
  headless: true,
  ignoreHTTPSErrors: true,
});
const page = await context.newPage();
await page.goto(`${ORIGIN}/login`);
await page.getByLabel("Adresse e-mail").fill(ACCOUNT);
await page.getByLabel("Mot de passe", { exact: true }).fill(PASSWORD);
await page.getByRole("button", { name: "Se connecter" }).click();
await page.getByRole("navigation", { name: "Navigation principale" }).waitFor();
await page.close();
await context.close();

const DEBUGGING_PORT = 9333;
const browser = spawn(
  chromium.executablePath(),
  [
    "--headless=new",
    `--remote-debugging-port=${String(DEBUGGING_PORT)}`,
    `--user-data-dir=${profile}`,
    // Le même trousseau factice que Playwright : le cookie enregistré reste lisible
    "--use-mock-keychain",
    "--ignore-certificate-errors",
    "--no-first-run",
    "about:blank",
  ],
  { stdio: "ignore" },
);
// Le port de débogage répond dès que le navigateur est prêt
for (let attempt = 0; attempt < 50; attempt += 1) {
  const isReady = await fetch(
    `http://127.0.0.1:${String(DEBUGGING_PORT)}/json/version`,
  )
    .then((response) => response.ok)
    .catch(() => false);
  if (isReady) {
    break;
  }
  await new Promise((resolve) => setTimeout(resolve, 200));
}

/** Un passage dans le navigateur connecté ; les mesures relues dans le rapport JSON. */
function measure(path) {
  execFileSync(
    "npx",
    [
      "--yes",
      LIGHTHOUSE,
      `${ORIGIN}${PATH}`,
      `--port=${String(DEBUGGING_PORT)}`,
      "--disable-storage-reset",
      "--only-categories=performance,accessibility,best-practices,seo",
      "--output=json",
      "--output=html",
      `--output-path=${path}`,
      "--quiet",
    ],
    {
      stdio: ["ignore", "inherit", "inherit"],
      env: { ...process.env, CHROME_PATH: chromium.executablePath() },
    },
  );
  const result = JSON.parse(readFileSync(`${path}.report.json`, "utf8"));
  return {
    path,
    finalUrl: result.finalDisplayedUrl,
    performance: result.categories.performance.score,
    accessibility: result.categories.accessibility.score,
    bestPractices: result.categories["best-practices"].score,
    seo: result.categories.seo.score,
    lcp: result.audits["largest-contentful-paint"].numericValue,
    tbt: result.audits["total-blocking-time"].numericValue,
    fcp: result.audits["first-contentful-paint"].numericValue,
    layoutShift: result.audits["cumulative-layout-shift"].numericValue,
  };
}

const runs = [];
try {
  for (let index = 1; index <= RUNS; index += 1) {
    runs.push(measure(`${report}-${String(index)}`));
  }
} finally {
  browser.kill();
  await new Promise((resolve) => setTimeout(resolve, 500));
  rmSync(profile, { recursive: true, force: true });
}
const median = [...runs].sort(
  (first, second) => first.performance - second.performance,
)[1];
for (const run of runs) {
  if (run !== median) {
    rmSync(`${run.path}.report.json`);
    rmSync(`${run.path}.report.html`);
  }
}
renameSync(`${median.path}.report.json`, `${report}.report.json`);
renameSync(`${median.path}.report.html`, `${report}.report.html`);
const lines = [
  `Page mesurée : ${median.finalUrl}`,
  `Performance (passages : ${runs.map((run) => String(Math.round(run.performance * 100))).join(", ")}) : médiane ${String(Math.round(median.performance * 100))} (cible ${String(MINIMUM_PERFORMANCE * 100)})`,
  `Accessibilité : ${String(Math.round(median.accessibility * 100))}`,
  `Bonnes pratiques : ${String(Math.round(median.bestPractices * 100))} ; SEO : ${String(Math.round(median.seo * 100))}`,
  `FCP ${String(Math.round(median.fcp))} ms ; LCP ${String(Math.round(median.lcp))} ms ; TBT ${String(Math.round(median.tbt))} ms`,
  `Décalage de mise en page (CLS) : ${median.layoutShift.toFixed(3)} (cible ≤ ${String(MAXIMUM_LAYOUT_SHIFT)})`,
];
console.log(lines.join("\n"));
// La page mesurée doit être la page demandée : une redirection vers la connexion ne compte pas
const isMeasured = median.finalUrl.endsWith(PATH);
process.exitCode =
  isMeasured &&
  median.performance >= MINIMUM_PERFORMANCE &&
  median.layoutShift <= MAXIMUM_LAYOUT_SHIFT
    ? 0
    : 1;
