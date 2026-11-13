// Mesure Lighthouse de la page d'accueil, sur téléphone (refonte 2, étape 2f) : `task lighthouse`.
//
// Cibles du sujet de la refonte : Performance ≥ 90, Accessibilité ≥ 95, aucun décalage de mise en
// page (CLS ≤ 0,1, le seuil « bon » des Core Web Vitals). La plateforme doit être démarrée
// (`task up`). Lighthouse est lancé à la demande par npx, version figée (pas une dépendance du
// projet), avec le Chromium déjà installé par Playwright. Rapports HTML et JSON dans
// docs/captures/design/refonte-2/apres/.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const LIGHTHOUSE = "lighthouse@13.5.0";
const PAGE = process.env.LIGHTHOUSE_URL ?? "https://localhost:5443/";
const MINIMUM_PERFORMANCE = 0.9;
const MINIMUM_ACCESSIBILITY = 0.95;
const MAXIMUM_LAYOUT_SHIFT = 0.1;

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const requireFromWeb = createRequire(join(root, "apps", "web", "package.json"));
const { chromium } = requireFromWeb("@playwright/test");
const folder =
  process.env.LIGHTHOUSE_FOLDER ?? join(here, "refonte-2", "apres");
// La carte graphique, à la demande : sans elle, le navigateur headless passe la planète en 2D
const GPU_FLAGS =
  process.env.LIGHTHOUSE_GPU === "1"
    ? " --use-angle=metal --ignore-gpu-blocklist --enable-gpu"
    : "";
mkdirSync(folder, { recursive: true });
const report = join(folder, "lighthouse-accueil-mobile");

/** Un passage de Lighthouse : rapports HTML et JSON, puis les mesures relues dans le JSON. */
function measure(path) {
  execFileSync(
    "npx",
    [
      "--yes",
      LIGHTHOUSE,
      PAGE,
      `--chrome-path=${chromium.executablePath()}`,
      // Le certificat de développement (mkcert) n'est pas connu du Chromium de Playwright
      `--chrome-flags=--headless=new --ignore-certificate-errors${GPU_FLAGS}`,
      "--only-categories=performance,accessibility",
      "--output=json",
      "--output=html",
      `--output-path=${path}`,
      "--quiet",
    ],
    // Lighthouse 13 cherche le navigateur par CHROME_PATH, l'option seule ne suffit plus
    {
      stdio: ["ignore", "inherit", "inherit"],
      env: { ...process.env, CHROME_PATH: chromium.executablePath() },
    },
  );
  const result = JSON.parse(readFileSync(`${path}.report.json`, "utf8"));
  return {
    path,
    performance: result.categories.performance.score,
    accessibility: result.categories.accessibility.score,
    layoutShift: result.audits["cumulative-layout-shift"].numericValue,
  };
}

// La note de performance varie de quelques points d'un passage à l'autre : on garde le passage
// médian sur trois, comme le recommande la documentation de Lighthouse (« Lighthouse variability »)
const RUNS = 3;
const runs = Array.from({ length: RUNS }, (_, index) =>
  measure(`${report}-${String(index + 1)}`),
);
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
const { performance, accessibility, layoutShift } = median;
const lines = [
  `Performance (passages : ${runs.map((run) => String(Math.round(run.performance * 100))).join(", ")}) : médiane ${String(Math.round(performance * 100))} (cible ${String(MINIMUM_PERFORMANCE * 100)})`,
  `Accessibilité : ${String(Math.round(accessibility * 100))} (cible ${String(MINIMUM_ACCESSIBILITY * 100)})`,
  `Décalage de mise en page (CLS) : ${layoutShift.toFixed(3)} (cible ≤ ${String(MAXIMUM_LAYOUT_SHIFT)})`,
];
console.log(lines.join("\n"));
const isWithinTargets =
  performance >= MINIMUM_PERFORMANCE &&
  accessibility >= MINIMUM_ACCESSIBILITY &&
  layoutShift <= MAXIMUM_LAYOUT_SHIFT;
process.exitCode = isWithinTargets ? 0 : 1;
