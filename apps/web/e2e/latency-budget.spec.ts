import { expect, test } from "@playwright/test";

import { budgetLimit, checkBudget, type LatencyReference } from "./latency-budget";

const REFERENCE: LatencyReference = {
  environment: "CI GitHub Actions",
  runId: 1,
  attempts: 2,
  commit: "abc1234",
  recordedAt: "2026-10-29T10:00:00Z",
  overallP95: 100,
  report: [
    { path: "/api/v1/me", p50: 30, p95: 50, max: 80 },
    { path: "/api/v1/portfolios/{portfolioId}/risk", p50: 90, p95: 200, max: 260 },
  ],
};

/** Budget de régression de la latence (NFR-01, ADR-004 §4 ter), calculé à la main : sans plateforme. */
test.describe("budget de régression du temps de réponse", () => {
  test("permet +30 % de la référence, et au moins 40 ms d'écart (bruit de mesure)", () => {
    // 200 × 1,3 = 260 > 200 + 40 ; 50 × 1,3 = 65 < 50 + 40 = 90
    expect(budgetLimit(200)).toBe(260);
    expect(budgetLimit(50)).toBe(90);
  });

  test("signale une lecture qui dépasse son budget, pas une lecture nouvelle", () => {
    const checks = checkBudget(
      [
        { path: "/api/v1/me", p50: 30, p95: 91, max: 120 },
        { path: "/api/v1/portfolios/{portfolioId}/risk", p50: 95, p95: 255, max: 280 },
        { path: "/api/v1/nouvelle-lecture", p50: 20, p95: 40, max: 50 },
      ],
      120,
      REFERENCE,
    );

    expect(checks.map((check) => [check.path, check.limit, check.isWithinBudget])).toEqual([
      ["/api/v1/me", 90, false],
      ["/api/v1/portfolios/{portfolioId}/risk", 260, true],
      ["/api/v1/nouvelle-lecture", null, true],
      ["toutes les lectures", 140, true],
    ]);
  });
});
