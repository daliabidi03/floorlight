import { describe, expect, it } from "vitest";

import type {
  ClassroomOverviewResponse,
  CompetitionResponse,
} from "@/shared/lib/api/generated/core-api";

import { instructorReadings } from "./instructor-readings";

const OVERVIEW = {
  learnerCount: 12,
  activeLearnerCount: 7,
  activeWindowDays: 7,
  strugglingFailedQuizzes: 2,
  struggling: [{ displayName: "Lina" }, { displayName: "Sami" }],
  courses: [
    { title: "Débutant", averagePassedShare: 0.6, startedCount: 9 },
    { title: "Intermédiaire", averagePassedShare: 0.2, startedCount: 3 },
  ],
} as ClassroomOverviewResponse;

describe("la bande du formateur (audit du 23/12/2026)", () => {
  it("nomme les apprenants à accompagner et le parcours à reprendre d'abord", () => {
    const competitions = [
      { status: "RUNNING", title: "Concours de la promotion", participantCount: 5 },
    ] as CompetitionResponse[];

    const [struggling, course, active, contest] = instructorReadings(OVERVIEW, competitions);

    expect(struggling).toMatchObject({ value: "2", detail: "Lina, Sami", tone: "warning" });
    expect(course).toMatchObject({ value: "Intermédiaire" });
    expect(active).toMatchObject({ value: "7/12" });
    expect(contest).toMatchObject({ value: "1", detail: "Concours de la promotion · 5 inscrits" });
  });

  it("attend la lecture sans annoncer un zéro", () => {
    expect(instructorReadings(null, null).map((reading) => reading.value)).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});
