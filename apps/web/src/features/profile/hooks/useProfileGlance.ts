import { useCanOpen } from "@/features/auth/hooks/useCanOpen";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import {
  type PortfolioResponse,
  useGetLearningProgress,
  useListMyChallenges,
  useListPortfolios,
} from "@/shared/lib/api/generated/core-api";
import { useGetGameRoom } from "@/shared/lib/api/generated/market-engine";

/** Ce que montre une tuile : rien tant qu'elle charge, `null` si la lecture a échoué. */
export type Figure<T> = { isLoading: true } | { isLoading: false; value: T | null };

function figureOf<T>(isEnabled: boolean, isPending: boolean, value: T | null): Figure<T> | null {
  if (!isEnabled) {
    return null;
  }
  return isPending ? { isLoading: true } : { isLoading: false, value };
}

/** Le portefeuille personnel le plus ancien : celui que le compte a ouvert en premier. */
function mainPortfolio(portfolios: PortfolioResponse[]): PortfolioResponse | null {
  return portfolios.find((portfolio) => portfolio.kind === "PERSONAL") ?? null;
}

/**
 * Mon profil en un coup d'œil (EXT-102) : la performance du portefeuille principal, la progression
 * dans l'Académie, le score de la salle de jeu et les badges. Chaque chiffre vient de son service ;
 * il n'est demandé que si le rôle y a droit (le serveur vérifie de toute façon). `null` : la tuile
 * n'a pas lieu d'être pour ce rôle.
 */
export function useProfileGlance() {
  const { hasPermission } = useCurrentUser();
  const canTrade = hasPermission("portfolio:manage");
  const canLearn = hasPermission("academy:learn");
  const canCompete = hasPermission("arena:compete");
  // Jouer est une permission à part (EXT-123) : le formateur et l'analyste apprennent sans jouer
  const canPlay = useCanOpen()("/game-room");
  const portfolios = useListPortfolios({ query: { enabled: canTrade } });
  const learning = useGetLearningProgress({ query: { enabled: canLearn } });
  const gameRoom = useGetGameRoom({ query: { enabled: canPlay } });
  const challenges = useListMyChallenges({ query: { enabled: canCompete } });

  const courses = learning.data?.status === 200 ? learning.data.data.courses : null;
  const room = gameRoom.data?.status === 200 ? gameRoom.data.data : null;
  const badges = challenges.data?.status === 200 ? challenges.data.data : null;
  const portfolioList = portfolios.data?.status === 200 ? portfolios.data.data : null;

  return {
    portfolio: figureOf(
      canTrade,
      portfolios.isPending,
      portfolioList === null ? null : { main: mainPortfolio(portfolioList) },
    ),
    academy: figureOf(
      canLearn,
      learning.isPending,
      courses === null
        ? null
        : {
            read: courses.reduce((sum, course) => sum + course.readCount, 0),
            total: courses.reduce((sum, course) => sum + course.lessonCount, 0),
          },
    ),
    gameRoom: figureOf(
      canPlay,
      gameRoom.isPending,
      room === null
        ? null
        : { score: room.totalScore, passed: room.passedLevels, total: room.levelCount },
    ),
    badges: figureOf(
      canCompete,
      challenges.isPending,
      badges === null ? null : { won: badges.badgeCount, total: badges.challenges.length },
    ),
  };
}
