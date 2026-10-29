/**
 * Enregistre le relevé de référence du budget de latence (NFR-01, ADR-004 §4 ter) à partir du
 * rapport d'une exécution de la CI : `task perf:reference RUN=<numéro de l'exécution>`.
 *
 * La référence vient toujours de la CI : c'est sur cette machine que le budget est contrôlé. On la
 * renouvelle seulement après un changement voulu (nouvelle lecture, calcul plus riche), jamais pour
 * faire passer un contrôle en échec (règle d'or 12).
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { LatencyLine, LatencyReference } from "./latency-budget";

const REPOSITORY = "daliabidi03/floorlight";
const ARTIFACT = "stack-report";
const REFERENCE_FILE = new URL("./latence-reference.json", import.meta.url);

interface MeasuredLatency {
  overallP95: number;
  report: LatencyLine[];
}

function gh(...args: string[]): string {
  return execFileSync("gh", ["--repo", REPOSITORY, ...args], { encoding: "utf8" });
}

/**
 * Le relevé joint au rapport Playwright (fichier JSON qui porte `overallP95`). Deux relevés : le
 * parcours a été relancé, l'exécution n'est pas une référence propre.
 */
function measuredLatency(reportData: string): MeasuredLatency {
  const found: MeasuredLatency[] = [];
  for (const name of readdirSync(reportData)) {
    if (!name.endsWith(".json")) {
      continue;
    }
    const content = JSON.parse(
      readFileSync(join(reportData, name), "utf8"),
    ) as Partial<MeasuredLatency>;
    if (content.overallP95 !== undefined && content.report !== undefined) {
      found.push({ overallP95: content.overallP95, report: content.report });
    }
  }
  const [measured, ...others] = found;
  if (measured === undefined) {
    throw new Error("aucun relevé de latence dans le rapport de cette exécution");
  }
  if (others.length > 0) {
    throw new Error("le parcours de latence a été relancé : choisissez une exécution sans relance");
  }
  return measured;
}

const runId = Number(process.argv[2]);
if (!Number.isInteger(runId) || runId <= 0) {
  throw new Error("donnez le numéro d'une exécution de la CI : task perf:reference RUN=<numéro>");
}
const run = JSON.parse(gh("run", "view", String(runId), "--json", "headSha,conclusion")) as {
  headSha: string;
  conclusion: string;
};
if (run.conclusion !== "success") {
  throw new Error(
    `l'exécution ${String(runId)} n'est pas réussie (${run.conclusion}) : pas de référence`,
  );
}
const folder = mkdtempSync(join(tmpdir(), "floorlight-latence-"));
try {
  gh("run", "download", String(runId), "--name", ARTIFACT, "--dir", folder);
  const measured = measuredLatency(join(folder, "apps", "web", "playwright-report", "data"));
  const reference: LatencyReference = {
    environment:
      "CI GitHub Actions, ubuntu-24.04 (machine décrite par l'étape « Machine de la CI »)",
    runId,
    commit: run.headSha,
    recordedAt: new Date().toISOString(),
    overallP95: measured.overallP95,
    report: measured.report,
  };
  writeFileSync(REFERENCE_FILE, `${JSON.stringify(reference, null, 2)}\n`);
  process.stdout.write(
    `Référence enregistrée : exécution ${String(runId)}, ${String(measured.report.length)} lectures, 95e centile global ${String(measured.overallP95)} ms.\n`,
  );
} finally {
  rmSync(folder, { recursive: true, force: true });
}
