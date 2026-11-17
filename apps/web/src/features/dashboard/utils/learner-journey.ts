import { evaluationPath } from "@/features/academy/utils/academy-text";
import { recommendedStep } from "@/features/academy/utils/next-step";
import type {
  CompetitionResponse,
  CourseProgressResponse,
  CourseResponse,
  LeaderboardResponse,
} from "@/shared/lib/api/generated/core-api";

/** La prochaine étape de l'Académie : la leçon à reprendre, ou l'évaluation d'un parcours. */
export interface NextStep {
  title: string;
  to: string;
}

export function nextStepOf(
  courses: CourseResponse[],
  progress: CourseProgressResponse[] | null,
): NextStep | null {
  const recommended = recommendedStep(courses, progress);
  if (recommended === null) {
    return null;
  }
  const { course, step } = recommended;
  return step.kind === "LESSON"
    ? { title: step.lesson.title, to: `/academy/lessons/${step.lesson.slug}` }
    : { title: `Évaluation du parcours ${course.title}`, to: evaluationPath(course.level) };
}

/** Les leçons validées (quiz réussi) sur toutes les leçons des trois parcours. */
export function validatedLessons(progress: CourseProgressResponse[]): {
  passed: number;
  total: number;
} {
  return {
    passed: progress.reduce((sum, course) => sum + course.passedCount, 0),
    total: progress.reduce((sum, course) => sum + course.lessonCount, 0),
  };
}

/** Le concours qui compte pour l'apprenant : celui où il est inscrit et qui tourne, d'abord. */
export function myCompetitionOf(competitions: CompetitionResponse[]): CompetitionResponse | null {
  const live = competitions.filter((competition) => !competition.isArchived);
  return (
    live.find((competition) => competition.status === "RUNNING" && competition.myEntry !== null) ??
    live.find((competition) => competition.status === "UPCOMING" && competition.myEntry !== null) ??
    null
  );
}

/** Un concours ouvert qu'il peut rejoindre : en cours ou à venir, sans inscription. */
export function joinableCompetitionOf(
  competitions: CompetitionResponse[],
): CompetitionResponse | null {
  return (
    competitions.find(
      (competition) =>
        !competition.isArchived &&
        competition.status !== "FINISHED" &&
        competition.myEntry === null,
    ) ?? null
  );
}

/** Mon rang dans le classement, et le nombre de participants classés. */
export function myRankOf(board: LeaderboardResponse): { rank: number; count: number } | null {
  const mine = board.standings.find((standing) => standing.isMe);
  return mine === undefined ? null : { rank: mine.rank, count: board.standings.length };
}
