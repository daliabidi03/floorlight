import { readFile, writeFile } from "node:fs/promises";

import { type APIRequestContext, expect, test } from "@playwright/test";

import {
  budgetMessage,
  checkBudget,
  type LatencyLine,
  type LatencyReference,
  NOISE_FLOOR_MS,
  RELATIVE_BUDGET,
} from "./latency-budget";
import { isAgainstRunningStack, signInAsNewClient } from "./session";

/** NFR-01 : temps de réponse de l'API au 95e centile, hors calculs longs (jobs asynchrones, Phase 5). */
const P95_TARGET_MS = 300;
/** 40 mesures par lecture : le 95e centile écarte les deux plus lentes, pas une seule (ADR-004 §4 ter). */
const SAMPLES_PER_REQUEST = 40;
/**
 * Tours d'échauffement, non comptés. Ce parcours est lancé seul, avant tous les autres (projet
 * « latency », playwright.config.ts) : en CI, sur la plateforme qui vient de démarrer, ses deux
 * premiers tours mesuraient la mise en route des JVM (compilation à la volée, premières
 * connexions), toutes lectures confondues, pas un temps de réponse établi (ADR-004 §4 quater).
 */
const WARM_UP_ROUNDS = 3;
/** Relevé de référence pris en CI (`task perf:reference RUN=<numéro>`) : le budget ne vaut qu'en CI. */
const REFERENCE_FILE = new URL("./latence-reference.json", import.meta.url);
const isOnCi = process.env.CI === "true";
/** Une requête toutes les 70 ms : sous le quota de 20 par seconde et par utilisateur (ADR-005 §6). */
const PAUSE_BETWEEN_REQUESTS_MS = 70;
const PERCENTILE = 0.95;

/** Le centile `rank` (0 à 1) d'une liste de durées, au rang le plus proche (nearest-rank). */
function percentile(durations: number[], rank: number): number {
  const sorted = [...durations].sort((first, second) => first - second);
  const index = Math.max(0, Math.ceil(rank * sorted.length) - 1);
  return sorted[index] ?? 0;
}

async function readReference(): Promise<LatencyReference | null> {
  try {
    return JSON.parse(await readFile(REFERENCE_FILE, "utf8")) as LatencyReference;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

async function pause(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, PAUSE_BETWEEN_REQUESTS_MS));
}

async function timed(api: APIRequestContext, path: string, token: string): Promise<number> {
  const start = performance.now();
  const response = await api.get(path, { headers: { Authorization: `Bearer ${token}` } });
  const duration = performance.now() - start;
  expect(response.status(), path).toBe(200);
  return duration;
}

/**
 * Tranche C7d de la Phase 4 sur la plateforme réelle (NFR-01) : les lectures des écrans, mesurées
 * à travers le gateway comme le navigateur les fait, 40 fois chacune après trois tours
 * d'échauffement. Le 95e centile de chacune, et
 * de l'ensemble, reste sous 300 ms ; en CI, il n'augmente pas de plus de 30 % par rapport au relevé
 * de référence (budget de régression, ADR-004 §4 ter). Le relevé complet est joint au rapport.
 */
test.describe("temps de réponse de l'API sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("le 95e centile de chaque lecture reste sous 300 ms", async ({ page }, testInfo) => {
    test.setTimeout(240_000);
    await signInAsNewClient(page, "latence");
    const api = page.request;
    const refreshed = await api.post("/api/v1/auth/refresh", {
      headers: { Accept: "application/json" },
    });
    expect(refreshed.status()).toBe(200);
    const { accessToken } = (await refreshed.json()) as { accessToken: string };
    const headers = { Authorization: `Bearer ${accessToken}` };
    const opened = await api.post("/api/v1/portfolios", {
      headers,
      data: { name: "Latence", referenceCurrency: "USD", initialCapital: "100000" },
    });
    expect(opened.status()).toBe(201);
    const { id } = (await opened.json()) as { id: string };
    // Deux positions : le risque et la performance calculent vraiment (le marché fermé, l'ordre attend)
    for (const [symbol, quantity] of [
      ["EURUSD", "1000"],
      ["KO", "5"],
    ]) {
      const ordered = await api.post("/api/v1/orders", {
        headers: { ...headers, "Idempotency-Key": crypto.randomUUID() },
        data: {
          portfolioId: id,
          symbol,
          side: "BUY",
          orderType: "MARKET",
          quantity,
          timeInForce: "GTC",
        },
      });
      expect(ordered.status(), symbol).toBe(201);
    }
    const portfolio = `/api/v1/portfolios/${id}`;
    const reads = [
      "/api/v1/me",
      "/api/v1/me/preferences",
      "/api/v1/me/dashboard",
      "/api/v1/glossary",
      "/api/v1/portfolios",
      portfolio,
      `${portfolio}/positions?status=OPEN`,
      `${portfolio}/allocation`,
      `${portfolio}/transactions`,
      `${portfolio}/risk`,
      `${portfolio}/performance`,
      `${portfolio}/risk-limits`,
      `${portfolio}/risk-alerts`,
      `${portfolio}/risk-snapshots`,
      `/api/v1/orders?portfolioId=${id}`,
      `/api/v1/protections?portfolioId=${id}`,
      "/api/v1/executions",
      "/api/v1/market/instruments",
      // Catalogue de plus de 1 000 instruments (ADR-016) : la page de l'écran Marchés, les plus
      // fortes variations du tableau de bord, les cotations des lignes visibles
      "/api/v1/market/instruments/page?size=100",
      "/api/v1/quotes/movers?count=14",
      "/api/v1/quotes?symbol=KO&symbol=AIR&symbol=EURUSD",
      "/api/v1/market/markets",
      "/api/v1/market/status",
    ];

    for (let round = 0; round < WARM_UP_ROUNDS; round += 1) {
      for (const path of reads) {
        await timed(api, path, accessToken);
        await pause();
      }
    }
    const durations = new Map<string, number[]>();
    for (let sample = 0; sample < SAMPLES_PER_REQUEST; sample += 1) {
      for (const path of reads) {
        const measured = await timed(api, path, accessToken);
        durations.set(path, [...(durations.get(path) ?? []), measured]);
        await pause();
      }
    }

    const report: LatencyLine[] = [...durations.entries()].map(([path, values]) => ({
      path: path.replace(id, "{portfolioId}"),
      p50: Math.round(percentile(values, 0.5)),
      p95: Math.round(percentile(values, PERCENTILE)),
      max: Math.round(Math.max(...values)),
    }));
    const overall = Math.round(percentile([...durations.values()].flat(), PERCENTILE));
    const reference = await readReference();
    const checks = reference === null ? [] : checkBudget(report, overall, reference);
    const file = testInfo.outputPath("latence-api.json");
    await writeFile(
      file,
      JSON.stringify(
        {
          overallP95: overall,
          targetMs: P95_TARGET_MS,
          samplesPerRequest: SAMPLES_PER_REQUEST,
          warmUpRounds: WARM_UP_ROUNDS,
          report,
          budget: {
            relativeIncrease: RELATIVE_BUDGET,
            noiseFloorMs: NOISE_FLOOR_MS,
            isEnforced: isOnCi && reference !== null,
            reference:
              reference === null
                ? null
                : {
                    runId: reference.runId,
                    commit: reference.commit,
                    recordedAt: reference.recordedAt,
                  },
            checks,
          },
        },
        null,
        2,
      ),
    );
    await testInfo.attach("latence-api", { path: file, contentType: "application/json" });

    expect(overall).toBeLessThan(P95_TARGET_MS);
    for (const line of report) {
      expect(line.p95, line.path).toBeLessThan(P95_TARGET_MS);
    }
    // Hors CI, la machine diffère de celle de la référence : le relevé est seulement joint
    if (isOnCi && reference !== null) {
      for (const check of checks) {
        expect(check.isWithinBudget, budgetMessage(check)).toBe(true);
      }
    }
  });
});
