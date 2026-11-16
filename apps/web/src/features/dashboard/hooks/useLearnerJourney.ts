import { useCanOpen } from "@/features/auth/hooks/useCanOpen";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useCourses } from "@/features/academy/hooks/useCourses";
import { useLearningProgress } from "@/features/academy/hooks/useLearningProgress";
import { useCompetitions } from "@/features/arena/hooks/useCompetitions";
import { useGetCompetitionLeaderboard } from "@/shared/lib/api/generated/core-api";
import { useGetGameRoom } from "@/shared/lib/api/generated/market-engine";

import {
  joinableCompetitionOf,
  myCompetitionOf,
  myRankOf,
  nextStepOf,
  validatedLessons,
} from "../utils/learner-journey";

/**
 * Ce que l'apprenant fait en dehors de son portefeuille (EXT-125) : l'Académie (leçons validées,
 * prochaine étape), la Salle des jeux (score) et l'Arène (rang). Chaque lecture n'est demandée que
 * si le rôle ouvre l'écran ; `null` pour une lecture absente, `undefined` pendant le chargement.
 */
export function useLearnerJourney() {
  const canOpen = useCanOpen();
  const { hasPermission } = useCurrentUser();
  const canPlay = canOpen("/game-room");
  const canCompete = hasPermission("arena:compete");
  const { courses, error: coursesError } = useCourses();
  const { progress, error: progressError } = useLearningProgress();
  const gameRoom = useGetGameRoom({ query: { enabled: canPlay } });
  const { competitions, error: competitionsError } = useCompetitions();
  const mine = canCompete && competitions !== null ? myCompetitionOf(competitions) : null;
  const board = useGetCompetitionLeaderboard(mine?.id ?? "", {
    query: { enabled: mine !== null && mine.status === "RUNNING", retry: false },
  });

  const academy =
    coursesError !== null || progressError !== null
      ? null
      : courses === null || progress === null
        ? undefined
        : {
            ...validatedLessons(progress.courses),
            next: nextStepOf(courses, progress.courses),
          };
  const room = !canPlay
    ? null
    : gameRoom.isError
      ? null
      : gameRoom.data?.status === 200
        ? gameRoom.data.data
        : undefined;
  const arena = !canCompete
    ? null
    : competitionsError !== null
      ? null
      : competitions === null
        ? undefined
        : {
            mine,
            joinable: joinableCompetitionOf(competitions),
            rank: board.data?.status === 200 ? myRankOf(board.data.data) : null,
            isRankPending: mine !== null && mine.status === "RUNNING" && board.isPending,
          };
  return { academy, room, arena, canPlay, canCompete };
}
