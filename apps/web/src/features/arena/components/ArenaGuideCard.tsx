import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useArenaGuide } from "../hooks/useArenaGuide";

/**
 * Ce qu'est l'Arène (EXT-83) : quatre réponses courtes, puis, dans un volet, chaque choix et sa
 * raison. Écrit dans core-api ; les règles citées sont celles qu'il applique.
 */
export function ArenaGuideCard() {
  const { guide, problem, retry } = useArenaGuide();
  return (
    <Card isContent title="L'Arène en quatre réponses">
      {problem !== null && (
        <ErrorState
          title="Guide indisponible"
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {guide === null && problem === null && <Skeleton className="h-32 w-full" />}
      {guide !== null && (
        <div className="flex flex-col gap-4">
          <dl className="grid gap-4 md:grid-cols-2">
            {guide.answers.map((item) => (
              <div key={item.question} className="flex flex-col gap-1">
                <dt className="font-medium text-text">{item.question}</dt>
                <dd className="text-sm text-text-muted">{item.answer}</dd>
              </div>
            ))}
          </dl>
          <details className="rounded-card border border-border p-3 sm:p-4">
            <summary className="cursor-pointer font-medium text-text">
              Pourquoi chaque choix
            </summary>
            <dl className="mt-3 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-[minmax(12rem,auto)_1fr] sm:gap-y-3">
              {guide.choices.map((item) => (
                <div key={item.choice} className="flex flex-col gap-1 sm:contents">
                  <dt className="text-text">{item.choice}</dt>
                  <dd className="text-text-muted">{item.why}</dd>
                </div>
              ))}
            </dl>
          </details>
        </div>
      )}
    </Card>
  );
}
