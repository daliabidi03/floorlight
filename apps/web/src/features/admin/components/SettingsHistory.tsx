import { History } from "lucide-react";
import { Link } from "react-router";

import { ROLE_LABELS } from "@/features/auth/utils/roles";
import type { AuditLogEntryResponse } from "@/shared/lib/api/generated/core-api";
import { formatDateTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { SETTINGS_HISTORY_SIZE, useSettingsHistory } from "../hooks/useSettingsHistory";
import { settingChangesOf, settingTargetOf } from "../utils/settings-history";

function authorOf(entry: AuditLogEntryResponse): string {
  const name = entry.actorDisplayName ?? "Compte inconnu";
  const roles = entry.actorRoles.map((role) => ROLE_LABELS[role] ?? role).join(", ");
  return roles === "" ? name : `${name} (${roles})`;
}

/**
 * Historique des modifications des paramètres de simulation (ADM-06, ADR-022 D11) : les dernières
 * lignes du journal d'audit chaîné, chaque réglage avec sa valeur d'avant et sa nouvelle valeur.
 */
export function SettingsHistory() {
  const timezone = usePreferencesStore((state) => state.timezone);
  const history = useSettingsHistory();

  const columns: DataTableColumn<AuditLogEntryResponse>[] = [
    {
      key: "occurredAt",
      header: "Date",
      isNumeric: true,
      render: (entry) => (
        <span className="whitespace-nowrap">{formatDateTime(entry.occurredAt, timezone)}</span>
      ),
    },
    { key: "target", header: "Réglage", render: settingTargetOf },
    {
      key: "changes",
      header: "Changements",
      render: (entry) => (
        <ul className="flex flex-col gap-0.5">
          {settingChangesOf(entry).map((change) => (
            <li key={change.label}>
              <span className="text-text-muted">{change.label} : </span>
              <span className="font-numeric">{change.before}</span>
              <span aria-hidden="true"> → </span>
              <span className="sr-only"> devient </span>
              <span className="font-numeric">{change.after}</span>
            </li>
          ))}
        </ul>
      ),
    },
    { key: "author", header: "Auteur", render: authorOf },
  ];

  if (history.isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }
  if (history.error !== null || history.entries === null) {
    const problem = toProblem(history.error);
    return (
      <ErrorState
        message={problem.detail}
        correlationId={problem.correlationId}
        onRetry={history.retry}
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-text-muted">
        {history.totalCount > SETTINGS_HISTORY_SIZE
          ? `Les ${String(SETTINGS_HISTORY_SIZE)} dernières modifications, sur ${String(history.totalCount)}. `
          : ""}
        Chaque ligne vient du journal d'audit chaîné, où market-engine l'inscrit dans les secondes
        qui suivent le changement.{" "}
        <Link to="/admin/audit-log" className="text-info-text underline underline-offset-4">
          Tout le journal d'audit
        </Link>
      </p>
      <DataTable
        caption="Historique des modifications des paramètres"
        columns={columns}
        rows={history.entries}
        getRowId={(entry) => String(entry.id)}
        emptyState={
          <EmptyState
            title="Aucune modification"
            description="Les paramètres de simulation sont ceux de l'installation : aucun administrateur ne les a changés."
            icon={<History size={20} aria-hidden="true" />}
          />
        }
      />
    </div>
  );
}
