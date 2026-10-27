import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

import type { ProblemDetails } from "@/shared/lib/api/problem";

/** Reporte sous chaque champ les erreurs de validation renvoyées par le serveur (VALIDATION_FAILED). */
export function showServerFieldErrors<Values extends FieldValues>(
  problem: ProblemDetails,
  setError: UseFormSetError<Values>,
  fields: readonly Path<Values>[],
): void {
  for (const field of fields) {
    const message = problem.fieldErrors[field];
    if (message !== undefined) {
      setError(field, { type: "server", message });
    }
  }
}
