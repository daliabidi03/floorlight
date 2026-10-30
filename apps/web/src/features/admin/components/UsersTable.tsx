import { Lock, ShieldCheck } from "lucide-react";

import { ROLE_LABELS } from "@/features/auth/utils/roles";
import type { AccountResponse } from "@/shared/lib/api/generated/core-api";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { DataBadge } from "@/shared/ui/DataBadge";

import { USERS_PAGE_SIZE } from "../hooks/useUserDirectory";
import { ACCOUNT_TYPE_LABELS, STATUS_LABELS } from "./accountLabels";
import { UserManageModal } from "./UserManageModal";

interface UsersTableProps {
  users: AccountResponse[];
  canManage: boolean;
}

/** Comptes de la page courante : identité, type, rôles, statut, sécurité, dernière connexion. */
export function UsersTable({ users, canManage }: UsersTableProps) {
  const timezone = usePreferencesStore((state) => state.timezone);
  return (
    <DataTable
      caption="Comptes utilisateurs"
      rows={users}
      getRowId={(user) => user.id}
      pageSize={USERS_PAGE_SIZE}
      emptyState={
        <EmptyState
          title="Aucun compte ne correspond"
          description="Modifiez les filtres, ou invitez un collaborateur."
        />
      }
      columns={[
        {
          key: "displayName",
          header: "Pseudonyme",
          render: (user) => (
            <span className="flex flex-wrap items-center gap-2">
              {user.displayName}
              {user.isDemo && <DataBadge kind="demo" />}
            </span>
          ),
          sortValue: (user) => user.displayName,
        },
        {
          key: "email",
          header: "E-mail",
          render: (user) => <span className="break-all">{user.email}</span>,
        },
        {
          key: "type",
          header: "Type",
          render: (user) => ACCOUNT_TYPE_LABELS[user.accountType] ?? user.accountType,
        },
        {
          key: "roles",
          header: "Rôles",
          render: (user) => user.roles.map((role) => ROLE_LABELS[role] ?? role).join(", "),
        },
        {
          key: "status",
          header: "Statut",
          render: (user) => (
            <span className="inline-flex items-center gap-1">
              {STATUS_LABELS[user.status] ?? user.status}
              {user.isLocked && (
                <span className="inline-flex items-center gap-1 text-warning-text">
                  <Lock size={14} aria-hidden="true" />
                  verrouillé
                </span>
              )}
            </span>
          ),
        },
        {
          key: "totp",
          header: "2FA",
          render: (user) =>
            user.isTotpEnabled ? (
              <span className="inline-flex items-center gap-1 text-gain-text">
                <ShieldCheck size={14} aria-hidden="true" />
                active
              </span>
            ) : (
              <span className="text-text-muted">inactive</span>
            ),
        },
        {
          key: "lastLoginAt",
          header: "Dernière connexion",
          isNumeric: true,
          render: (user) =>
            user.lastLoginAt === null ? "jamais" : formatDateTime(user.lastLoginAt, timezone),
          sortValue: (user) => user.lastLoginAt ?? "",
        },
        ...(canManage
          ? [
              {
                key: "actions",
                header: "Actions",
                render: (user: AccountResponse) => <UserManageModal user={user} />,
              },
            ]
          : []),
      ]}
    />
  );
}
