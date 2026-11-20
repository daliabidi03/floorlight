import type { Page } from "@playwright/test";

import marketSignals from "../src/test/fixtures/market-signals.json" with { type: "json" };
import prediction from "../src/test/fixtures/trend-prediction.json" with { type: "json" };
import trendModels from "../src/test/fixtures/trend-models.json" with { type: "json" };
import { FULL_RUN } from "../src/test/fake-stress-run";

/**
 * IA de l'interface seule (Phase 7) : la prédiction de KO et les versions de ses modèles, réponses
 * réelles exportées d'ai-service après un entraînement sur l'historique Yahoo Finance. Les autres
 * instruments n'ont pas de modèle. L'entraînement lui-même est vérifié sur la plateforme démarrée
 * (trend-prediction.spec.ts).
 */
/** Le stress test des écrans simulés (EXT-176). */
export const INTERFACE_STRESS_RUN_ID = FULL_RUN.id;

export async function mockAi(page: Page): Promise<void> {
  await page.route("**/api/v1/ai/predictions/*", (route) => {
    const symbol = new URL(route.request().url()).pathname.split("/").at(-1) ?? "";
    return route.fulfill({
      json: { symbol, prediction: symbol === prediction.symbol ? prediction : null },
    });
  });
  await page.route("**/api/v1/ai/market-signals/*", (route) => {
    const symbol = new URL(route.request().url()).pathname.split("/").at(-1) ?? "";
    return route.fulfill({ json: { ...marketSignals, symbol } });
  });
  await page.route("**/api/v1/ai/asset-scores/*", (route) => {
    const symbol = new URL(route.request().url()).pathname.split("/").at(-1) ?? "";
    return route.fulfill({ json: { symbol, score: null } });
  });
  await page.route("**/api/v1/ai/sentiment/instruments/*", (route) => {
    const symbol = new URL(route.request().url()).pathname.split("/").at(-1) ?? "";
    return route.fulfill({
      json: {
        symbol,
        days: [],
        latest: [],
        analysedSince: "2026-08-01",
        method: "FinBERT",
        credit: "FinBERT",
        disclaimer: "Simulation éducative — pas un conseil en investissement.",
      },
    });
  });
  await page.route("**/api/v1/ai/sentiment/themes", (route) =>
    route.fulfill({
      json: {
        themes: [],
        recentArticles: 0,
        previousArticles: 0,
        firstRecentDay: "2026-10-20",
        method: "Mots des titres de 7 jours",
      },
    }),
  );
  await page.route("**/api/v1/ai/sentiment/market", (route) =>
    route.fulfill({
      json: {
        days: [],
        analysedSince: "2026-08-01",
        method: "FinBERT",
        credit: "FinBERT",
        disclaimer: "Simulation éducative — pas un conseil en investissement.",
      },
    }),
  );
  await page.route("**/api/v1/ai/portfolio-recommendations*", (route) =>
    route.fulfill({ json: { recommendation: null } }),
  );
  await page.route("**/api/v1/ai/sentiment/status", (route) =>
    route.fulfill({ json: { latestRun: null, analysedArticles: 0, credit: "FinBERT" } }),
  );
  await page.route("**/api/v1/ai/asset-analyses", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/v1/ai/agent-runs", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/v1/risk-lab/banks", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/v1/risk-lab/model-comparisons/latest", (route) =>
    route.fulfill({ json: { comparison: null } }),
  );
  await page.route("**/api/v1/risk-lab/scenarios**", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/v1/risk-lab/stress-tests", (route) => route.fulfill({ json: [] }));
  // L'espace de résultats d'un stress test (EXT-176) : un test complet ; ses analyses à la demande
  // répondent « introuvable », la page le dit sans casser
  await page.route(`**/api/v1/risk-lab/stress-tests/${INTERFACE_STRESS_RUN_ID}`, (route) =>
    route.fulfill({ json: FULL_RUN }),
  );
  await page.route(`**/api/v1/risk-lab/stress-tests/${INTERFACE_STRESS_RUN_ID}/**`, (route) =>
    route.fulfill({ status: 404, json: { status: 404, detail: "Analyse introuvable." } }),
  );
  await page.route("**/api/v1/risk-lab/actuarial/studies", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/v1/ai/agent-models/runs", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/v1/ai/portfolio-recommendations/mine", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route("**/api/v1/ai/datasets", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/v1/ai/asset-score-models", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/v1/ai/trend-models", (route) => route.fulfill({ json: trendModels }));
  await page.route("**/api/v1/ai/prediction-analyses", (route) => route.fulfill({ json: [] }));
}
