import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { CardHint } from "@/shared/ui/CardHint";
import { KpiCard } from "@/shared/ui/KpiCard";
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
      {/* La règle des badges à un clic (ⓘ) : les défis eux-mêmes passent avant (EXT-113, 120 mots) */}
      <div className="lg:max-w-72">
        <KpiCard
          label="Badges gagnés"
          value={badgeCountText(challenges.badgeCount, challenges.challenges.length)}
          info={
            <CardHint title="Badges gagnés" text="Vérifiés sur votre historique ; jamais repris." />
          }
        />
      </div>
      <ul aria-label="Défis" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {challenges.challenges.map((challenge) => (
          <ChallengeCard key={challenge.code} challenge={challenge} />
        ))}
      </ul>
    </div>
  );
}
