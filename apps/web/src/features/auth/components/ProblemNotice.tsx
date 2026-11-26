import type { ProblemDetails } from "@/shared/lib/api/problem";
import { CopyReferenceButton } from "@/shared/ui/CopyReferenceButton";
import { Notice } from "@/shared/ui/Notice";

/** Erreur renvoyée par l'API, avec la liste des règles enfreintes et la référence de la requête. */
export function ProblemNotice({ problem, title }: { problem: ProblemDetails; title?: string }) {
  return (
    <Notice tone="error" title={title ?? problem.detail}>
      {title !== undefined && <p>{problem.detail}</p>}
      {problem.violations.length > 0 && (
        <ul className="mt-1 list-disc pl-5">
          {problem.violations.map((violation) => (
            <li key={violation}>{violation}</li>
          ))}
        </ul>
      )}
      {problem.correlationId !== null && (
        <p className="mt-1">
          <CopyReferenceButton reference={problem.correlationId} />
        </p>
      )}
    </Notice>
  );
}
