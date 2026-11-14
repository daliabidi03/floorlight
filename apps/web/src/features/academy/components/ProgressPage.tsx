import { BackLink } from "@/shared/ui/BackLink";
import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useLearningProgress } from "../hooks/useLearningProgress";
import { useMyBadges } from "../hooks/useMyBadges";
import { LearningProgressView } from "./LearningProgressView";
import { ProgressHighlights } from "./ProgressHighlights";

/**
 * Ma progression (FOR-07, EXT-114) : en chiffres d'abord (leçons, compétences, badges), puis par parcours (leçons validées, exercices réussis, évaluation finale),
 * mes scores aux quiz, les compétences acquises et mon historique d'activité.
 */
export function ProgressPage() {
  const { progress, isLoading, error, retry } = useLearningProgress();
  const badges = useMyBadges();
  return (
    <div className="flex flex-col gap-6">
      <BackLink to="/academy" label="Académie" />
      <PageHeader
        title="Ma progression"
        description="Une leçon se valide avec 4 bonnes réponses sur 5 ; un parcours, avec son évaluation."
      />
      {isLoading && <Skeleton className="h-96 w-full" />}
      {error !== null && (
        <ErrorState
          message={toProblem(error).detail}
          correlationId={toProblem(error).correlationId}
          onRetry={retry}
        />
      )}
      {progress !== null && <ProgressHighlights progress={progress} badges={badges} />}
      {progress !== null && <LearningProgressView progress={progress} isOwn />}
    </div>
  );
}
