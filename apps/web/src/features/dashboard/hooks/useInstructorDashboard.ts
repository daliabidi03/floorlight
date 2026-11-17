import { useCompetitions } from "@/features/arena/hooks/useCompetitions";
import {
  useGetClassroomOverview,
  useListLessonContents,
} from "@/shared/lib/api/generated/core-api";

import { currentCompetitions, latestPublished } from "../utils/instructor-dashboard";

/** Les dernières leçons montrées. */
const LATEST_LESSONS = 3;

/**
 * Les lectures du tableau de bord du formateur (EXT-126) : la classe en un coup d'œil, ses
 * concours, ses derniers contenus. Chacune garde son état : une panne n'efface pas les autres.
 */
export function useInstructorDashboard() {
  const overview = useGetClassroomOverview();
  const { competitions, error: competitionsError, retry: retryCompetitions } = useCompetitions();
  const lessons = useListLessonContents();
  return {
    overview: overview.data?.status === 200 ? overview.data.data : null,
    overviewError: overview.error,
    retryOverview: () => void overview.refetch(),
    competitions: competitions === null ? null : currentCompetitions(competitions),
    competitionsError,
    retryCompetitions,
    lessons:
      lessons.data?.status === 200
        ? latestPublished(lessons.data.data.lessons, LATEST_LESSONS)
        : null,
    lessonsError: lessons.error,
    retryLessons: () => void lessons.refetch(),
  };
}
