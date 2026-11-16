import { ROLE_LABELS } from "@/features/auth/utils/roles";
import type { AuditLogEntryResponse } from "@/shared/lib/api/generated/core-api";
import { formatDateTimeSeconds } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { SidePanel } from "@/shared/ui/SidePanel";

import { auditTargetIdLabel, auditTargetLabel } from "../utils/audit-targets";

interface AuditEntryPanelProps {
  entry: AuditLogEntryResponse | null;
  onClose: () => void;
}

/**
 * Le détail d'une ligne du journal (SEC-07, refonte 2 ADR-022 D11) : tous ses champs, dont ses deux
 * empreintes en entier, pour vérifier la chaîne à la main. Aucune donnée personnelle n'y figure.
 */
export function AuditEntryPanel({ entry, onClose }: AuditEntryPanelProps) {
  const timezone = usePreferencesStore((state) => state.timezone);
  return (
    <SidePanel
      open={entry !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title={entry === null ? "Ligne du journal" : `Ligne n° ${String(entry.id)}`}
      {...(entry === null ? {} : { description: entry.actionLabel })}
    >
      {entry !== null && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-text-muted">Date</dt>
          <dd className="font-numeric">
            {formatDateTimeSeconds(new Date(entry.occurredAt), timezone)}
          </dd>
          <dt className="text-text-muted">Action</dt>
          <dd>
            {entry.actionLabel}{" "}
            <span className="font-numeric text-xs text-text-muted">({entry.action})</span>
          </dd>
          <dt className="text-text-muted">Acteur</dt>
          <dd>
            {entry.actorId === null
              ? "Visiteur anonyme"
              : `${entry.actorDisplayName ?? "Compte inconnu"} (${
                  entry.actorRoles.map((role) => ROLE_LABELS[role] ?? role).join(", ") ||
                  "sans rôle"
                })`}
          </dd>
          <dt className="text-text-muted">Cible</dt>
          <dd className="break-all">
            {entry.targetType === null
              ? "—"
              : `${entry.targetDisplayName ?? auditTargetLabel(entry.targetType)} · ${auditTargetIdLabel(entry.targetType, entry.targetId)}`}
          </dd>
          <dt className="text-text-muted">Détails</dt>
          <dd>
            {Object.keys(entry.details).length === 0 ? (
              "—"
            ) : (
              <ul className="flex flex-col gap-0.5">
                {Object.entries(entry.details).map(([name, value]) => (
                  <li key={name}>
                    <span className="text-text-muted">{name} :</span> {value}
                  </li>
                ))}
              </ul>
            )}
          </dd>
          <dt className="text-text-muted">Corrélation</dt>
          <dd className="font-numeric break-all">{entry.correlationId ?? "—"}</dd>
          <dt className="text-text-muted">Empreinte précédente</dt>
          <dd className="font-numeric text-xs break-all">{entry.previousHash}</dd>
          <dt className="text-text-muted">Empreinte</dt>
          <dd className="font-numeric text-xs break-all">{entry.hash}</dd>
        </dl>
      )}
    </SidePanel>
  );
}
