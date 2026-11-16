import { describe, expect, it } from "vitest";

import type {
  CompetitionResponse,
  CourseAverageResponse,
  LessonEntryResponse,
} from "@/shared/lib/api/generated/core-api";

import { currentCompetitions, latestPublished, weakestCourse } from "./instructor-dashboard";

describe("le tableau de bord du formateur (EXT-126)", () => {
  it("garde les concours en cours puis à venir, sans les finis ni les archivés", () => {
    const list = [
      { id: "a", status: "UPCOMING", startsAt: "2026-12-01", isArchived: false },
      { id: "b", status: "FINISHED", startsAt: "2026-10-01", isArchived: false },
      { id: "c", status: "RUNNING", startsAt: "2026-11-10", isArchived: false },
      { id: "d", status: "RUNNING", startsAt: "2026-11-01", isArchived: true },
    ] as CompetitionResponse[];

    expect(currentCompetitions(list).map((competition) => competition.id)).toEqual(["c", "a"]);
  });

  it("montre les dernières leçons publiées", () => {
    const lessons = [
      { slug: "vieille", status: "PUBLISHED", updatedAt: "2026-10-01T00:00:00Z" },
      { slug: "brouillon", status: "DRAFT", updatedAt: "2026-11-15T00:00:00Z" },
      { slug: "recente", status: "PUBLISHED", updatedAt: "2026-11-14T00:00:00Z" },
    ] as LessonEntryResponse[];

    expect(latestPublished(lessons, 3).map((lesson) => lesson.slug)).toEqual([
      "recente",
      "vieille",
    ]);
  });

  it("nomme le parcours le plus faible parmi ceux commencés", () => {
    const courses = [
      { title: "Débutant", averagePassedShare: 0.6 },
      { title: "Intermédiaire", averagePassedShare: 0.2 },
      { title: "Avancé", averagePassedShare: null },
    ] as CourseAverageResponse[];

    expect(weakestCourse(courses)?.title).toBe("Intermédiaire");
    expect(
      weakestCourse([{ title: "Avancé", averagePassedShare: null }] as CourseAverageResponse[]),
    ).toBeNull();
  });
});
