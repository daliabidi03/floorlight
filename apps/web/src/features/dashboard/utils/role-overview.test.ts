import { describe, expect, it } from "vitest";

import type {
  ClassroomOverviewResponse,
  SupervisionResponse,
} from "@/shared/lib/api/generated/core-api";
import type { AdminDataSourceResponse } from "@/shared/lib/api/generated/market-engine";
import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";

import type { StressReading } from "./analyst-dashboard";
import { adminOverview, analystOverview, instructorOverview } from "./role-overview";

function platform(states: boolean[]): SupervisionResponse {
  return {
    metrics: {
      services: states.map((isUp, index) => ({ job: `s${String(index)}`, isUp, errorRatio: 0 })),
    },
    sources: [],
  } as unknown as SupervisionResponse;
}

const ADMIN = {
  supervision: platform([true, true]),
  sources: [{ name: "BBC News", state: "LATE" }] as AdminDataSourceResponse[],
  statistics: null,
  isSupervisionLoading: false,
  areSourcesRead: true,
};

describe("la carte vedette de l'administrateur (ADR-117)", () => {
  it("dit que tout fonctionne et compte les sources à revoir", () => {
    const overview = adminOverview(ADMIN);

    expect(overview.main.value).toBe("Tous accessibles");
    expect(overview.gauge).toMatchObject({ value: "2/2", share: 1 });
    expect(overview.steps[0]?.title).toMatch(/Revoir 1\ssource/);
  });

  it("nomme le service en panne", () => {
    const overview = adminOverview({ ...ADMIN, supervision: platform([true, false]) });

    expect(overview.main).toMatchObject({ detail: "Ne répond pas : s1.", tone: "bad" });
    expect(overview.gauge?.share).toBe(0.5);
  });

  it("n'annonce ni zéro ni succès sans lecture", () => {
    const pending = adminOverview({
      ...ADMIN,
      supervision: null,
      sources: null,
      isSupervisionLoading: true,
      areSourcesRead: false,
    });
    expect(pending.main.value).toBeNull();
    expect(pending.cells[0]?.value).toBeNull();

    const failed = adminOverview({ ...ADMIN, supervision: null, sources: null });
    expect(failed.main.value).toBe("—");
    expect(failed.cells[0]).toMatchObject({ value: "—", detail: "Lecture impossible." });
  });
});

describe("la carte vedette de l'analyste", () => {
  it("compare la solvabilité la plus basse au seuil exigé", () => {
    const reading = {
      light: "RED",
      banks: [{ worstSolvency: 0.13 }, { worstSolvency: 0.08 }],
      belowSolvency: [],
      solvencyThreshold: 0.1,
    } as unknown as StressReading;
    const run = { id: "r1", scenarioName: "Récession", computedAt: "2026-12-15T10:00:00Z" };

    const overview = analystOverview([], { run: run as StressRunResponse, reading }, new Date());

    expect(overview.main.value).toBe("Zone rouge");
    expect(overview.gauge?.share).toBeCloseTo(0.8);
    expect(overview.link.to).toBe("/stress-testing/results/r1");
  });
});

describe("la carte vedette du formateur", () => {
  const classroom = {
    learnerCount: 12,
    activeLearnerCount: 3,
    activeWindowDays: 7,
    struggling: [{ displayName: "Brahim" }],
    courses: [{ title: "Débutant", averagePassedShare: 0.5, startedCount: 4 }],
  } as ClassroomOverviewResponse;

  it("met l'apprenant à accompagner en première étape", () => {
    const overview = instructorOverview(classroom, []);

    expect(overview.main.value).toBe("3 sur 12");
    expect(overview.gauge?.share).toBe(0.5);
    expect(overview.steps[0]).toMatchObject({
      context: "Brahim",
      to: "/academy/learners?filtre=difficulte",
    });
  });

  it("dit une classe vide sans jauge, et une lecture des concours en échec", () => {
    const empty = { ...classroom, learnerCount: 0, courses: [], struggling: [] };

    const overview = instructorOverview(empty, null, true);

    expect(overview.main.detail).toBe("Aucun apprenant réel pour l'instant.");
    expect(overview.gauge).toBeNull();
    expect(overview.cells.at(-1)).toMatchObject({ value: "—", detail: "Lecture impossible." });
  });
});
