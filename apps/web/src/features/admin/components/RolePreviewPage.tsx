import { Check, Eye, Minus } from "lucide-react";
import { useSearchParams } from "react-router";

import { visibleNavigation } from "@/app/navigation";
import { ROLE_LABELS } from "@/features/dashboard/utils/dashboard-role";
import {
  COMMAND_CENTER_ZONES,
  quickActionsOf,
  ROLE_BLOCKS,
  ROLE_PURPOSES,
} from "@/features/dashboard/utils/role-dashboards";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Tabs } from "@/shared/ui/Tabs";

import { type PreviewedRole, useRolePreview } from "../hooks/useRolePreview";

const ROLES: PreviewedRole[] = ["TRADER", "INSTRUCTOR", "ANALYST"];
const ROLE_PARAMETER = "role";

function isPreviewedRole(value: string | null): value is PreviewedRole {
  return ROLES.some((role) => role === value);
}

/** Le menu, le tableau de bord et les droits d'un rôle, lus dans ses permissions. */
function RolePreview({ role }: { role: PreviewedRole }) {
  const preview = useRolePreview(role);
  if (preview.error !== null) {
    const problem = toProblem(preview.error);
    return (
      <ErrorState
        message={problem.detail}
        correlationId={problem.correlationId}
        onRetry={preview.retry}
      />
    );
  }
  if (preview.role === null) {
    return <Skeleton className="h-96 w-full" />;
  }
  const permissions = preview.role.permissions;
  const menu = visibleNavigation((permission) => permissions.includes(permission));
  return (
    <div
      className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
      data-primary
    >
      <Card title="Son tableau de bord">
        <p className="text-text">{ROLE_PURPOSES[role]}</p>
        {/* Le Command Center, le même pour tous : chaque zone dit si ses droits l'ouvrent (EXT-243) */}
        <h3 className="mt-4 text-sm text-text-muted">Le Command Center, zone par zone</h3>
        <ul className="mt-1 flex flex-col gap-1.5" aria-label="Zones du Command Center">
          {COMMAND_CENTER_ZONES.map((zone) => {
            const isOpen = zone.permission === null || permissions.includes(zone.permission);
            return (
              <li key={zone.title} className="flex items-start gap-2 text-sm">
                {isOpen ? (
                  <Check size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-gain-text" />
                ) : (
                  <Minus size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-text-muted" />
                )}
                <span className={isOpen ? "text-text" : "text-text-muted"}>
                  <span className="font-medium">{zone.title}</span>
                  {isOpen ? ` : ${zone.content}` : " : fermée pour ce rôle"}
                </span>
              </li>
            );
          })}
        </ul>
        <h3 className="mt-4 text-sm text-text-muted">Sa vue détaillée, bloc par bloc</h3>
        <ol className="mt-1 flex list-decimal flex-col gap-1 pl-5 text-text">
          {ROLE_BLOCKS[role].map((block) => (
            <li key={block}>{block}</li>
          ))}
        </ol>
        <h3 className="mt-4 text-sm text-text-muted">Ses actions rapides</h3>
        <ul className="mt-1 flex flex-wrap gap-2">
          {quickActionsOf(role).map((action) => (
            <li
              key={action.label}
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-sm text-text-muted"
            >
              <action.icon size={14} aria-hidden="true" />
              {action.label}
            </li>
          ))}
        </ul>
      </Card>
      <div className="flex min-w-0 flex-col gap-3">
        <FoldedPanel
          title={`Son menu · ${String(menu.reduce((total, group) => total + group.screens.length, 0))} écrans`}
        >
          <div className="flex flex-col gap-4">
            {menu.map((group) => (
              <div key={group.label} className="flex flex-col gap-1">
                <h3 className="text-sm text-text-muted">{group.label}</h3>
                <ul className="flex flex-col gap-1" aria-label={`Menu : ${group.label}`}>
                  {group.screens.map((screen) => (
                    <li key={screen.path}>{screen.label}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </FoldedPanel>
        <FoldedPanel title={`Ses droits · ${String(permissions.length)} autorisations`}>
          <ul className="flex flex-col gap-2">
            {permissions.map((permission) => (
              <li key={permission} className="text-sm text-text">
                {preview.descriptions.get(permission) ?? permission}
              </li>
            ))}
          </ul>
        </FoldedPanel>
      </div>
    </div>
  );
}

/**
 * L'aperçu par rôle (EXT-127) : le menu, le tableau de bord et les droits d'un rôle, en lecture
 * seule. Il ne prend l'identité d'aucun compte et ne permet aucune action ; le serveur inscrit
 * chaque ouverture au journal d'audit chaîné.
 */
export function RolePreviewPage() {
  const [params, setParams] = useSearchParams();
  const asked = params.get(ROLE_PARAMETER);
  const role: PreviewedRole = isPreviewedRole(asked) ? asked : "TRADER";
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Aperçu par rôle"
        backLink={{ to: "/dashboard", label: "Tableau de bord" }}
      />
      {/* Une ligne au lieu d'un encadré (EXT-243, partie C) : les onglets remontent */}
      <p className="flex items-start gap-2 text-sm text-text-muted">
        <Eye size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-info-text" />
        <span>
          <span className="font-medium text-text">Lecture seule</span> : cet aperçu ne prend
          l'identité d'aucun compte et ne permet aucune action. Chaque ouverture est inscrite au
          journal d'audit.
        </span>
      </p>
      <Tabs
        label="Rôle montré"
        value={role}
        stickyTopClassName="top-0"
        isAsideAlwaysShown
        aside={
          <p role="status" className="flex items-center gap-2 text-sm text-text">
            <Eye size={16} aria-hidden="true" className="shrink-0 text-info-text" />
            <span>
              Rôle simulé : <span className="font-semibold">{ROLE_LABELS[role]}</span>
            </span>
          </p>
        }
        onValueChange={(value) => {
          setParams({ [ROLE_PARAMETER]: value }, { replace: true });
        }}
        items={ROLES.map((item) => ({
          value: item,
          label: ROLE_LABELS[item],
          content: <RolePreview role={item} />,
        }))}
      />
    </div>
  );
}
