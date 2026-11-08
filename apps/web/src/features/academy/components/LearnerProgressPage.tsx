import { useParams } from "react-router";

import { BackLink } from "@/shared/ui/BackLink";
import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useLearnerProgress, useLearners } from "../hooks/useLearners";
import { LearningProgressView } from "./LearningProgressView";

/** La progression d'un élève suivi (ADR-027 D5) : la même vue que « Ma progression » (FOR-07). */
export function LearnerProgressPage() {
  const { userId = "" } = useParams();
  const { progress, isLoading, error, retry } = useLearnerProgress(userId);
  const { learners } = useLearners();
  const name = learners?.find((learner) => learner.userId === userId)?.displayName;
  return (
    <div className="flex flex-col gap-6">
      <BackLink to="/academy/learners" label="Suivi des apprenants" />
      <PageHeader
        title={name === undefined ? "Progression d'un élève" : `Progression de ${name}`}
        description="Ce que l'élève voit dans « Ma progression » : parcours, scores aux quiz, compétences acquises et activité."
      />
      {isLoading && <Skeleton className="h-96 w-full" />}
      {error !== null && (
        <ErrorState
          message={toProblem(error).detail}
          correlationId={toProblem(error).correlationId}
          onRetry={retry}
        />
      )}
      {progress !== null && <LearningProgressView progress={progress} isOwn={false} />}
    </div>
  );
}
