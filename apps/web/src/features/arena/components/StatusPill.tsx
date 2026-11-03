import type { CompetitionResponse } from "@/shared/lib/api/generated/core-api";

import { STATUS_LABELS } from "../utils/competition-text";

/** « En cours », « À venir », « Terminé » ; « Archivé » en plus pour qui gère les concours. */
export function StatusPill({ competition }: { competition: CompetitionResponse }) {
  return (
    <span className="flex flex-wrap gap-2">
      <span className="rounded-full border border-border px-2 py-0.5 text-xs text-text">
        {STATUS_LABELS[competition.status]}
      </span>
      {competition.isArchived && (
        <span className="rounded-full border border-border px-2 py-0.5 text-xs text-text-muted">
          Archivé
        </span>
      )}
    </span>
  );
}
