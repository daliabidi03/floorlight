import { describe, expect, it } from "vitest";

import {
  filterAnalyses,
  indexAnalyses,
  NO_ANALYSIS_FILTERS,
  type ServiceJob,
  isEverySourceSettled,
} from "./analysis-index";
import { SUMMARY_EXTRAS } from "@/test/fake-stress-analyses";

const NOW = new Date("2026-11-08T12:00:00Z");

function job(overrides: Partial<ServiceJob>): ServiceJob {
  return {
    service: "market-engine",
    jobId: "job-1",
    kind: "backtest",
    status: "RUNNING",
    progress: 40,
    message: "Calcul des stratégies",
    resultId: null,
    error: null,
    createdAt: "2026-11-08T11:00:00Z",
    startedAt: null,
    finishedAt: null,
    ...overrides,
  };
}

const ENTRIES = indexAnalyses({
  backtests: [
    {
      id: "b1",
      name: "Croisement de moyennes",
      symbol: "KO",
      currency: "USD",
      firstDay: "2025-01-02",
      lastDay: "2026-10-30",
      initialCapital: "10000",
      isSynthetic: false,
      createdAt: "2026-11-01T09:00:00Z",
      strategies: [],
    },
  ],
  stressRuns: [
    {
      id: "s1",
      scenarioCode: "RATE_SHOCK",
      scenarioName: "Hausse des taux",
      computedAt: "2026-11-07T09:00:00Z",
      ...SUMMARY_EXTRAS,
      horizon: 3,
      baseYear: 2024,
      years: [2025, 2026, 2027],
    },
  ],
  predictions: [
    {
      id: "p1",
      symbol: "AAPL",
      createdAt: "2026-10-01T09:00:00Z",
      prediction: {} as never,
    },
  ],
  jobs: [
    job({ jobId: "j-running" }),
    job({ jobId: "j-done", status: "SUCCEEDED" }),
    job({
      jobId: "j-failed",
      kind: "stress_test",
      status: "FAILED",
      error: "Scénario introuvable",
      createdAt: "2026-11-06T09:00:00Z",
    }),
  ],
});

describe("toutes mes analyses sur une liste (EXT-30)", () => {
  it("réunit les résultats des trois services, du plus récent au plus ancien", () => {
    expect(ENTRIES.map((entry) => entry.id)).toEqual(["j-running", "s1", "j-failed", "b1", "p1"]);
  });

  it("ajoute les calculs qui n'ont pas abouti, avec leur statut et leur raison, jamais les réussis", () => {
    const failed = ENTRIES.find((entry) => entry.id === "j-failed");

    expect(failed).toMatchObject({
      type: "STRESS_TEST",
      status: "FAILED",
      detail: "Scénario introuvable · Référence : j-failed",
    });
    expect(ENTRIES.find((entry) => entry.id === "j-done")).toBeUndefined();
    expect(ENTRIES.find((entry) => entry.id === "j-running")?.status).toBe("RUNNING");
  });

  it("sait rouvrir chaque résultat là où il a été calculé", () => {
    expect(ENTRIES.find((entry) => entry.id === "b1")?.reopen).toEqual({
      kind: "link",
      to: "/strategies?backtest=b1",
    });
    expect(ENTRIES.find((entry) => entry.id === "p1")?.reopen).toEqual({
      kind: "prediction",
      id: "p1",
    });
  });

  it("filtre par type, statut, période et instrument", () => {
    const only = (filters: Partial<typeof NO_ANALYSIS_FILTERS>) =>
      filterAnalyses(ENTRIES, { ...NO_ANALYSIS_FILTERS, ...filters }, NOW).map((entry) => entry.id);

    expect(only({ type: "STRESS_TEST" })).toEqual(["s1", "j-failed"]);
    expect(only({ status: "DONE" })).toEqual(["s1", "b1", "p1"]);
    expect(only({ days: "7" })).toEqual(["j-running", "s1", "j-failed"]);
    expect(only({ days: "30" })).toEqual(["j-running", "s1", "j-failed", "b1"]);
    expect(only({ text: "ko" })).toEqual(["b1"]);
    expect(only({ text: "hausse" })).toEqual(["s1"]);
  });
});

describe("le nombre d'analyses attend toutes les listes (EXT-241, V-11)", () => {
  it("n'est réglé que lorsque chaque liste permise a ses données ou son échec", () => {
    const read = { isAllowed: true, data: [], failure: null };
    const pending = { isAllowed: true, data: null, failure: null };
    const forbidden = { isAllowed: false, data: null, failure: null };
    const failed = { isAllowed: true, data: null, failure: new Error("503") };

    expect(isEverySourceSettled([read, pending])).toBe(false);
    expect(isEverySourceSettled([read, forbidden, failed])).toBe(true);
  });
});
