import type {
  ModelFamilyGuideResponse,
  ModelsGuideResponse,
} from "@/shared/lib/api/generated/ai-service";
import type { ProblemDetails } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";

const FAMILY_ROWS: { key: keyof ModelFamilyGuideResponse; label: string }[] = [
  { key: "candidates", label: "En concurrence" },
  { key: "validation", label: "Jugés sur" },
  { key: "criterion", label: "Retenu selon" },
  { key: "reference", label: "À battre" },
  { key: "activation", label: "Activation" },
];

/**
 * « À quoi sert cette page » (EXT-80) : pourquoi elle existe, quand s'en servir, à quoi elle sert,
 * comment les modèles sont choisis ; puis les critères de chaque famille, dans un volet. Lu dans
 * ai-service, réglages compris. La page attend le guide avant de montrer cette carte et ce qui suit
 * (AiModelsPage) : elle n'a pas d'état de chargement propre. Replié (EXT-115) : la page s'ouvre sur
 * les modèles, comme l'Arène sur ses concours ; une erreur reste visible.
 */
export function ModelsGuideCard({
  guide,
  problem,
  retry,
}: {
  guide: ModelsGuideResponse | null;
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
    <FoldedPanel title="Comprendre cette page">
      <div className="flex flex-col gap-5">
        <dl className="grid gap-4 md:grid-cols-2">
          {guide.questions.map((item) => (
            <div key={item.question} className="flex flex-col gap-1">
              <dt className="font-medium text-text">{item.question}</dt>
              <dd className="text-sm text-text-muted">{item.answer}</dd>
            </div>
          ))}
        </dl>
        <details className="rounded-card border border-border p-3 sm:p-4">
          <summary className="cursor-pointer font-medium text-text">
            Les critères de choix, famille par famille
          </summary>
          <ul className="mt-4 grid gap-4 lg:grid-cols-2">
            {guide.families.map((family) => (
              <li
                key={family.code}
                aria-label={family.title}
                className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-3 sm:p-4"
              >
                <h3 className="font-medium text-text">{family.title}</h3>
                <dl className="grid gap-3 text-sm sm:grid-cols-[minmax(7rem,auto)_1fr] sm:gap-x-4 sm:gap-y-2">
                  {FAMILY_ROWS.map((row) => (
                    <div key={row.key} className="flex flex-col gap-0.5 sm:contents">
                      <dt className="text-text">{row.label}</dt>
                      <dd className="text-text-muted">{family[row.key]}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        </details>
      </div>
    </FoldedPanel>
  );
}
