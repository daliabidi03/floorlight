import { formatDateTime } from "@/shared/i18n/format";
import { useSearchAuditLogs } from "@/shared/lib/api/generated/core-api";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { EmptyState } from "@/shared/ui/EmptyState";
import { Skeleton } from "@/shared/ui/Skeleton";

/** Les dernières actions d'administration sur un compte, lues dans le journal d'audit. */
const HISTORY_SIZE = 20;

/**
 * Journal d'un compte (ADM-01, SEC-07) : rôles changés, désactivation, déverrouillage… du plus
 * récent au plus ancien, avec l'administrateur qui a agi.
 */
export function UserAuditHistory({ userId }: { userId: string }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const result = useSearchAuditLogs({ targetType: "USER", targetId: userId, size: HISTORY_SIZE });
  const entries = result.data?.status === 200 ? result.data.data.items : [];
  if (result.isPending) {
    return <Skeleton className="h-40 w-full" />;
  }
  if (entries.length === 0) {
    return (
      <EmptyState
        title="Aucune action d'administration"
        description="Les changements faits sur ce compte (rôles, statut, 2FA) s'inscriront ici."
      />
    );
  }
  return (
    <ol aria-label="Actions sur ce compte" className="flex flex-col divide-y divide-border text-sm">
      {entries.map((entry) => (
        <li key={entry.id} className="flex flex-col gap-0.5 py-2">
          <span className="font-medium">{entry.actionLabel}</span>
          <span className="text-xs text-text-muted">
            {formatDateTime(entry.occurredAt, timezone)} · par{" "}
            {entry.actorDisplayName ?? "un compte inconnu"}
            {Object.keys(entry.details).length > 0 &&
              ` · ${Object.entries(entry.details)
                .map(([name, value]) => `${name} : ${value}`)
                .join(" · ")}`}
          </span>
        </li>
      ))}
    </ol>
  );
}
