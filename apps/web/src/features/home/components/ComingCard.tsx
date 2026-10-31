import { Clock } from "lucide-react";

/**
 * Un module pas encore construit, annoncé honnêtement (ADR-015 D1) : ce qu'il fera et sa phase,
 * sans aucun résultat inventé.
 */
export function ComingCard({
  title,
  phase,
  description,
}: {
  title: string;
  phase: string;
  description: string;
}) {
  return (
    <article className="flex flex-col gap-2 rounded-card border border-dashed border-border p-5">
      <p className="inline-flex items-center gap-1.5 self-start rounded-full border border-border px-2 py-0.5 text-xs text-text-muted">
        <Clock aria-hidden="true" className="size-3" />À venir · {phase}
      </p>
      <h3 className="text-lg">{title}</h3>
      <p className="text-sm text-text-muted">{description}</p>
    </article>
  );
}
