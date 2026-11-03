import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";

import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useLearningProgress } from "../hooks/useLearningProgress";
import { LearningProgressView } from "./LearningProgressView";

/**
 * Ma progression (FOR-07) : par parcours (leçons validées, exercices réussis, évaluation finale),
 * mes scores aux quiz, les compétences acquises et mon historique d'activité.
 */
export function ProgressPage() {
  const { progress, isLoading, error, retry } = useLearningProgress();
  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/academy"
        className="inline-flex w-fit items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Académie
      </Link>
      <PageHeader
        title="Ma progression"
        description="Une leçon est validée par son quiz (80 % de bonnes réponses : 4 sur 5), un parcours par son évaluation finale."
      />
      {isLoading && <Skeleton className="h-96 w-full" />}
      {error !== null && (
        <ErrorState
          message={toProblem(error).detail}
          correlationId={toProblem(error).correlationId}
          onRetry={retry}
        />
      )}
      {progress !== null && <LearningProgressView progress={progress} isOwn />}
    </div>
  );
}
