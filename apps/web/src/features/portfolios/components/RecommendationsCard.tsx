import { useFollowedAiJob } from "@/features/admin/hooks/useFollowedAiJob";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";

import {
  usePortfolioRecommendation,
  useStartRecommendation,
} from "../hooks/usePortfolioRecommendation";
import { RecommendationView } from "./RecommendationView";

const AI_PERMISSION = "ai:use";

function RecommendationsContent({ portfolioId }: { portfolioId: string }) {
  const { recommendation, isLoading, problem, retry } = usePortfolioRecommendation(portfolioId);
  const start = useStartRecommendation(portfolioId);
  const { job, cancel, isCancelling } = useFollowedAiJob(start.jobId, start.refresh);
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  return (
    <Card
      title="Recommandations"
      description="Une autre répartition des mêmes lignes, pour moins de risque ou plus de rendement attendu."
      actions={
        <Button
          disabled={start.isStarting || isRunning}
          onClick={() => {
            start.start();
          }}
        >
          {start.isStarting ? "Envoi…" : "Proposer un rééquilibrage"}
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        {start.problem !== null && (
          <Notice tone="error" title="Proposition refusée">
            {start.problem.detail}
          </Notice>
        )}
        {job !== null && job.status !== "SUCCEEDED" && (
          <JobProgress
            title="Proposition de rééquilibrage"
            status={job.status}
            progress={job.progress}
            message={job.message}
            error={job.error}
            onCancel={cancel}
            isCancelling={isCancelling}
          />
        )}
        {isLoading && <Skeleton className="h-40 w-full" />}
        {problem !== null && (
          <ErrorState
            message={problem.detail}
            correlationId={problem.correlationId}
            onRetry={retry}
          />
        )}
        {recommendation === null && (
          <EmptyState
            title="Pas encore de proposition"
            description="Il faut au moins deux lignes ouvertes. Le calcul prend quelques secondes."
          />
        )}
        {recommendation !== null && recommendation !== undefined && (
          <RecommendationView key={recommendation.id} recommendation={recommendation} />
        )}
      </div>
    </Card>
  );
}

/** Recommandations de rééquilibrage (IA-PRD-02), pour qui a le droit d'utiliser l'IA. */
export function RecommendationsCard({ portfolioId }: { portfolioId: string }) {
  const { hasPermission } = useCurrentUser();
  return hasPermission(AI_PERMISSION) ? <RecommendationsContent portfolioId={portfolioId} /> : null;
}
