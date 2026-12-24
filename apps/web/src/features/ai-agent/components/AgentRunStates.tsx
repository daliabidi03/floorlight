import type { ProblemDetails } from "@/shared/lib/api/problem";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

/** Les onglets d'un entraînement sans entraînement montré : en lecture, en panne, ou aucun encore. */
export function AgentRunStates({
  isLoading,
  problem,
  onRetry,
  isEmpty,
}: {
  isLoading: boolean;
  problem: ProblemDetails | null;
  onRetry: () => void;
  isEmpty: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      {isLoading && <Skeleton className="h-96 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={onRetry}
        />
      )}
      {isEmpty && (
        <EmptyState
          title="Pas encore d'entraînement"
          description="Ouvrez « Entraîner un agent » et choisissez un actif : il apprend en une minute environ."
        />
      )}
    </div>
  );
}
