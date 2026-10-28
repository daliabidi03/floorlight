import { ROLE_LABELS } from "@/features/auth/utils/roles";
import type { AuditLogEntryResponse } from "@/shared/lib/api/generated/core-api";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { AUDIT_PAGE_SIZE } from "../hooks/useAuditLog";

const HASH_PREVIEW_LENGTH = 12;

function actorOf(entry: AuditLogEntryResponse): string {
  if (entry.actorId === null) {
    return "Visiteur anonyme";
  }
  const roles = entry.actorRoles.map((role) => ROLE_LABELS[role] ?? role).join(", ");
  const name = entry.actorDisplayName ?? "Compte inconnu";
  return roles === "" ? name : `${name} (${roles})`;
}

function targetOf(entry: AuditLogEntryResponse): string {
  if (entry.targetType === null) {
    return "—";
  }
  return entry.targetDisplayName ?? `${entry.targetType} ${entry.targetId ?? ""}`.trim();
}

/** Lignes du journal, de la plus récente à la plus ancienne ; aucune donnée personnelle n'y figure. */
export function AuditLogTable({ entries }: { entries: AuditLogEntryResponse[] }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  return (
    <DataTable
      caption="Journal d'audit"
      rows={entries}
      getRowId={(entry) => String(entry.id)}
      pageSize={AUDIT_PAGE_SIZE}
      emptyState={
        <EmptyState
          title="Aucune ligne"
          description="Aucune opération ne correspond à ces filtres : élargissez la période ou retirez un filtre."
        />
      }
      columns={[
        { key: "id", header: "N°", isNumeric: true, render: (entry) => entry.id },
        {
          key: "occurredAt",
          header: "Date",
          isNumeric: true,
          render: (entry) => formatDateTime(entry.occurredAt, timezone),
        },
        { key: "action", header: "Action", render: (entry) => entry.actionLabel },
        { key: "actor", header: "Acteur", render: actorOf },
        { key: "target", header: "Cible", render: targetOf },
        {
          key: "details",
          header: "Détails",
          render: (entry) => (
            <span className="text-text-muted">
              {Object.entries(entry.details)
                .map(([name, value]) => `${name} : ${value}`)
                .join(" · ") || "—"}
            </span>
          ),
        },
        {
          key: "hash",
          header: "Empreinte",
          isNumeric: true,
          render: (entry) => (
            <span title={entry.hash}>{entry.hash.slice(0, HASH_PREVIEW_LENGTH)}…</span>
          ),
        },
      ]}
    />
  );
}
