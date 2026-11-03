import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { KpiCard } from "@/shared/ui/KpiCard";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useChallenges } from "../hooks/useChallenges";
import { badgeCountText } from "../utils/challenge-text";
import { ChallengeCard } from "./ChallengeCard";

/**
 * Défis et badges (FOR-06, ADR-026 D5-D6) : chaque défi se vérifie sur l'historique du compte et
 * donne son badge ; un badge gagné le reste.
 */
export function ChallengesSection() {
  const { challenges, error, retry } = useChallenges();
  if (error !== null) {
    return <ErrorState message={toProblem(error).detail} onRetry={retry} />;
  }
  if (challenges === null) {
    return (
      <div aria-busy="true" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[18rem_1fr]">
        <KpiCard
          label="Badges gagnés"
          value={badgeCountText(challenges.badgeCount, challenges.challenges.length)}
        />
        <Notice tone="info" title="Vérifiés sur ce que vous avez vraiment fait">
          Ordres, protections, leçons, quiz et concours : chaque défi se vérifie sur
          l&apos;historique de votre compte, à chaque visite. Un badge gagné le reste, même si vous
          vendez ensuite.
        </Notice>
      </div>
      <ul aria-label="Défis" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {challenges.challenges.map((challenge) => (
          <ChallengeCard key={challenge.code} challenge={challenge} />
        ))}
      </ul>
    </div>
  );
}
