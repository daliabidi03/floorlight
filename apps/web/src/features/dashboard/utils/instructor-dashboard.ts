import type {
  CompetitionResponse,
  CourseAverageResponse,
  LessonEntryResponse,
} from "@/shared/lib/api/generated/core-api";

/** Les concours qui comptent pour le formateur : en cours, puis à venir, par date de début. */
export function currentCompetitions(competitions: CompetitionResponse[]): CompetitionResponse[] {
  const order = { RUNNING: 0, UPCOMING: 1, FINISHED: 2 } as const;
  return competitions
    .filter((competition) => !competition.isArchived && competition.status !== "FINISHED")
    .sort(
      (first, second) =>
        order[first.status] - order[second.status] || first.startsAt.localeCompare(second.startsAt),
    );
}

/** Les dernières leçons publiées, la plus récemment modifiée d'abord. */
export function latestPublished(
  lessons: LessonEntryResponse[],
  count: number,
): LessonEntryResponse[] {
  return lessons
    .filter((lesson) => lesson.status === "PUBLISHED")
    .sort((first, second) => second.updatedAt.localeCompare(first.updatedAt))
    .slice(0, count);
}

/** « À retenir » : le parcours commencé où la classe valide le moins, ou rien à dire. */
export function weakestCourse(courses: CourseAverageResponse[]): CourseAverageResponse | null {
  const started = courses.filter((course) => course.averagePassedShare !== null);
  if (started.length === 0) {
    return null;
  }
  return started.reduce((weakest, course) =>
    (course.averagePassedShare ?? 0) < (weakest.averagePassedShare ?? 0) ? course : weakest,
  );
}

/**
 * La progression moyenne de la classe (EXT-203) : la part moyenne des leçons validées de chaque
 * parcours, pondérée par le nombre d'apprenants qui l'ont commencé. Rien si personne n'a commencé.
 */
export function classAverage(courses: CourseAverageResponse[]): number | null {
  const started = courses.filter((course) => course.averagePassedShare !== null);
  const learners = started.reduce((total, course) => total + course.startedCount, 0);
  if (learners === 0) {
    return null;
  }
  const weighted = started.reduce(
    (total, course) => total + (course.averagePassedShare ?? 0) * course.startedCount,
    0,
  );
  return weighted / learners;
}
