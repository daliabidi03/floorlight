import type { AgentRunResponse } from "@/shared/lib/api/generated/ai-service";
import { Card } from "@/shared/ui/Card";

/**
 * La fiche du modèle (EXT-148) : méthode, données, découpage, ce que l'agent voit et peut faire,
 * récompense, coûts et version, puis ce que le résultat ne dit pas. Tout vient de l'ai-service,
 * pour cet entraînement-là.
 */
export function AgentModelCard({ run }: { run: AgentRunResponse }) {
  const facts = run.modelCard ?? [];
  const limits = run.limits ?? [];
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[2fr_1fr]">
      <Card title="Fiche du modèle" headingLevel={2}>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[11rem_1fr]">
          {facts.map((fact) => (
            <div key={fact.label} className="contents">
              <dt className="text-sm font-medium text-text">{fact.label}</dt>
              <dd className="text-sm text-text-muted">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card title="Ses limites" headingLevel={2}>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-text-muted">
          {limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
