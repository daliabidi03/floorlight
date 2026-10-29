import { writeFile } from "node:fs/promises";

import { type APIRequestContext, expect, test } from "@playwright/test";

import { isAgainstRunningStack, signInAsNewClient } from "./session";

/** NFR-01 : temps de réponse de l'API au 95e centile, hors calculs longs (jobs asynchrones, Phase 5). */
const P95_TARGET_MS = 300;
const SAMPLES_PER_REQUEST = 20;
/** Une requête toutes les 70 ms : sous le quota de 20 par seconde et par utilisateur (ADR-005 §6). */
const PAUSE_BETWEEN_REQUESTS_MS = 70;
const PERCENTILE = 0.95;

/** Le centile `rank` (0 à 1) d'une liste de durées, au rang le plus proche (nearest-rank). */
function percentile(durations: number[], rank: number): number {
  const sorted = [...durations].sort((first, second) => first - second);
  const index = Math.max(0, Math.ceil(rank * sorted.length) - 1);
  return sorted[index] ?? 0;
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
 * à travers le gateway comme le navigateur les fait, 20 fois chacune. Le 95e centile de chacune, et
 * de l'ensemble, reste sous 300 ms ; le relevé complet est joint au rapport du parcours.
 */
test.describe("temps de réponse de l'API sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("le 95e centile de chaque lecture reste sous 300 ms", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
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
      "/api/v1/market/markets",
      "/api/v1/market/status",
    ];

    const durations = new Map<string, number[]>();
    for (let sample = 0; sample < SAMPLES_PER_REQUEST; sample += 1) {
      for (const path of reads) {
        const measured = await timed(api, path, accessToken);
        durations.set(path, [...(durations.get(path) ?? []), measured]);
        await new Promise((resolve) => setTimeout(resolve, PAUSE_BETWEEN_REQUESTS_MS));
      }
    }

    const report = [...durations.entries()].map(([path, values]) => ({
      path: path.replace(id, "{portfolioId}"),
      p50: Math.round(percentile(values, 0.5)),
      p95: Math.round(percentile(values, PERCENTILE)),
      max: Math.round(Math.max(...values)),
    }));
    const overall = Math.round(percentile([...durations.values()].flat(), PERCENTILE));
    const file = testInfo.outputPath("latence-api.json");
    await writeFile(
      file,
      JSON.stringify({ overallP95: overall, targetMs: P95_TARGET_MS, report }, null, 2),
    );
    await testInfo.attach("latence-api", { path: file, contentType: "application/json" });

    expect(overall).toBeLessThan(P95_TARGET_MS);
    for (const line of report) {
      expect(line.p95, line.path).toBeLessThan(P95_TARGET_MS);
    }
  });
});
