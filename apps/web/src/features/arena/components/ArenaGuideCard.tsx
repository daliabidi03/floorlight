import type { ArenaGuideResponse } from "@/shared/lib/api/generated/core-api";
import type { ProblemDetails } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";

/**
 * Ce qu'est l'Arène (EXT-83) : quatre réponses courtes, puis, dans un volet, chaque choix et sa
 * raison. Écrit dans core-api ; les règles citées sont celles qu'il applique. Fermé par défaut
 * (EXT-113) : la page s'ouvre sur les concours, et chaque onglet dit déjà où l'on est ; le guide
 * est à un clic, comme « Comment apprendre ici » dans l'Académie. Une erreur reste visible.
 * L'Arène attend le guide avant de montrer ce volet (ArenaPage) : il n'a pas d'état de chargement.
 */
export function ArenaGuideCard({
  guide,
  problem,
  retry,
}: {
  guide: ArenaGuideResponse | null;
  problem: ProblemDetails | null;
  retry: () => void;
}) {
  if (problem !== null) {
    return (
      <ErrorState
        title="Guide indisponible"
        message={problem.detail}
        correlationId={problem.correlationId}
        onRetry={retry}
      />
    );
  }
  if (guide === null) {
    return null;
  }
  return (
    <FoldedPanel title="L'Arène en quatre réponses">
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
          <summary className="cursor-pointer font-medium text-text">Pourquoi chaque choix</summary>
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
    </FoldedPanel>
  );
}
