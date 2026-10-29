/**
 * Enregistre le relevé de référence du budget de latence (NFR-01, ADR-004 §4 ter) à partir des
 * rapports d'une exécution de la CI : `task perf:reference RUN=<numéro de l'exécution>`.
 *
 * La référence vient toujours de la CI, la machine du contrôle. Elle réunit au moins deux tentatives
 * du même commit (relancer une fois le job « Plateforme réelle » avant de l'enregistrer) et garde,
 * pour chaque lecture, le 95e centile le plus lent : la variation normale d'une exécution à l'autre
 * reste dans la référence. On la renouvelle seulement après un changement voulu (nouvelle lecture,
 * calcul plus riche), jamais pour faire passer un contrôle en échec (règle d'or 12).
 */
import { execFileSync } from "node:child_process";
import {
  closeSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { LatencyLine, LatencyReference } from "./latency-budget";

const REPOSITORY = "daliabidi03/floorlight";
const ARTIFACT = "stack-report";
const MINIMUM_ATTEMPTS = 2;
const REFERENCE_FILE = new URL("./latence-reference.json", import.meta.url);

interface MeasuredLatency {
  overallP95: number;
  report: LatencyLine[];
}

function gh(...args: string[]): string {
  return execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

/**
 * Le relevé joint au rapport Playwright d'une tentative (fichier JSON qui porte `overallP95`). Deux
 * relevés : le parcours a été relancé, la tentative n'est pas une référence propre.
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
    throw new Error("aucun relevé de latence dans un rapport de cette exécution");
  }
  if (others.length > 0) {
    throw new Error("le parcours de latence a été relancé dans une tentative : pas de référence");
  }
  return measured;
}

/** Pour chaque lecture, le 95e centile le plus lent des tentatives (les autres valeurs : la première). */
function slowestOf(measures: MeasuredLatency[]): MeasuredLatency {
  const [first, ...others] = measures;
  if (first === undefined) {
    throw new Error("aucun relevé");
  }
  return {
    overallP95: Math.max(...measures.map((measure) => measure.overallP95)),
    report: first.report.map((line) => ({
      ...line,
      p95: Math.max(
        line.p95,
        ...others.map(
          (measure) => measure.report.find((other) => other.path === line.path)?.p95 ?? 0,
        ),
      ),
    })),
  };
}

const runId = Number(process.argv[2]);
if (!Number.isInteger(runId) || runId <= 0) {
  throw new Error("donnez le numéro d'une exécution de la CI : task perf:reference RUN=<numéro>");
}
const run = JSON.parse(
  gh("run", "view", String(runId), "--repo", REPOSITORY, "--json", "headSha,conclusion"),
) as { headSha: string; conclusion: string };
if (run.conclusion !== "success") {
  throw new Error(
    `l'exécution ${String(runId)} n'est pas réussie (${run.conclusion}) : pas de référence`,
  );
}
const artifacts = (
  JSON.parse(gh("api", `repos/${REPOSITORY}/actions/runs/${String(runId)}/artifacts`)) as {
    artifacts: { id: number; name: string }[];
  }
).artifacts.filter((artifact) => artifact.name === ARTIFACT);
if (artifacts.length < MINIMUM_ATTEMPTS) {
  throw new Error(
    `il faut au moins ${String(MINIMUM_ATTEMPTS)} tentatives : relancez une fois le job « Plateforme réelle » de cette exécution`,
  );
}
const folder = mkdtempSync(join(tmpdir(), "floorlight-latence-"));
try {
  const measures = artifacts.map((artifact) => {
    const archive = join(folder, `${String(artifact.id)}.zip`);
    const content = join(folder, String(artifact.id));
    // Écrite directement dans le fichier : l'archive (traces, captures) dépasse la mémoire tampon
    const output = openSync(archive, "w");
    try {
      execFileSync(
        "gh",
        ["api", `repos/${REPOSITORY}/actions/artifacts/${String(artifact.id)}/zip`],
        { stdio: ["ignore", output, "inherit"] },
      );
    } finally {
      closeSync(output);
    }
    execFileSync("unzip", ["-q", archive, "-d", content]);
    return measuredLatency(join(content, "apps", "web", "playwright-report", "data"));
  });
  const slowest = slowestOf(measures);
  const reference: LatencyReference = {
    environment:
      "CI GitHub Actions, ubuntu-24.04 (machine décrite par l'étape « Machine de la CI »)",
    runId,
    attempts: measures.length,
    commit: run.headSha,
    recordedAt: new Date().toISOString(),
    overallP95: slowest.overallP95,
    report: slowest.report,
  };
  writeFileSync(REFERENCE_FILE, `${JSON.stringify(reference, null, 2)}\n`);
  process.stdout.write(
    `Référence enregistrée : exécution ${String(runId)}, ${String(measures.length)} tentatives, ${String(slowest.report.length)} lectures, 95e centile global ${String(slowest.overallP95)} ms.\n`,
  );
} finally {
  rmSync(folder, { recursive: true, force: true });
}
