import { Lock, Settings2, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { ALL_ROLES, ROLE_LABELS } from "@/features/auth/utils/roles";
import {
  type AccountResponse,
  SearchUsersAccountType,
  SearchUsersRole,
  SearchUsersSort,
  SearchUsersStatus,
} from "@/shared/lib/api/generated/core-api";
import { formatDateTime, formatDayIn } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { parseTableView, useTableState } from "@/shared/lib/table-state";
import { AdminTable, type AdminTableColumn } from "@/shared/ui/AdminTable";
import { Button } from "@/shared/ui/Button";
import { ActiveFilterChips } from "@/shared/ui/ActiveFilterChips";
import { CardHint } from "@/shared/ui/CardHint";
import { ColumnPicker } from "@/shared/ui/ColumnPicker";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FilterPanel } from "@/shared/ui/FilterPanel";
import { Pagination } from "@/shared/ui/Pagination";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { StatusPill } from "@/shared/ui/StatusPill";
import { TableToolbar } from "@/shared/ui/TableToolbar";
import { TextField } from "@/shared/ui/TextField";

import {
  DEFAULT_USERS_VIEW,
  NO_USER_FILTERS,
  USER_FILTERS_SCHEMA,
  type UserFilters,
  useUserDirectory,
} from "../hooks/useUserDirectory";
import { ACCOUNT_TYPE_LABELS, STATUS_LABELS } from "./accountLabels";
import { ExportCsvButton } from "./ExportCsvButton";
import { SavedViewsMenu } from "./SavedViewsMenu";
import { UserBulkActions } from "./UserBulkActions";
import { UserDetailPanel } from "./UserDetailPanel";

const ANY = { value: "", label: "Tous" };

function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

/** Valeur d'une liste déroulante → valeur connue de l'API, ou aucun filtre. */
function known<Value extends string>(values: Record<string, Value>, value: string): Value | "" {
  return Object.values(values).find((item) => item === value) ?? "";
}

/** Les filtres choisis, en pastilles qui se retirent une à une. */
function chipsOf(filters: UserFilters): { key: string; label: string; without: UserFilters }[] {
  return [
    ...(filters.query.trim() === ""
      ? []
      : [
          {
            key: "query",
            label: `« ${filters.query.trim()} »`,
            without: { ...filters, query: "" },
          },
        ]),
    ...(filters.accountType === ""
      ? []
      : [
          {
            key: "accountType",
            label: ACCOUNT_TYPE_LABELS[filters.accountType] ?? filters.accountType,
            without: { ...filters, accountType: "" as const },
          },
        ]),
    ...(filters.role === ""
      ? []
      : [
          {
            key: "role",
            label: roleLabel(filters.role),
            without: { ...filters, role: "" as const },
          },
        ]),
    ...(filters.status === ""
      ? []
      : [
          {
            key: "status",
            label: STATUS_LABELS[filters.status] ?? filters.status,
            without: { ...filters, status: "" as const },
          },
        ]),
  ];
}

/**
 * Onglet « Comptes » (ADM-01, refonte 2 ADR-022 D11, EXT-27) : recherche globale, filtres avancés
 * repliables et en pastilles, vues enregistrées, colonnes choisies, tri et pagination par le
 * serveur, export CSV de toute la liste, actions groupées sur les comptes cochés, détail dans un
 * panneau latéral.
 */
export function UsersAccountsTab() {
  const timezone = usePreferencesStore((state) => state.timezone);
  const table = useTableState<UserFilters>(DEFAULT_USERS_VIEW);
  const directory = useUserDirectory(table.filters, table.sort, table.page);
  const [openedUserId, setOpenedUserId] = useState<string | null>(null);
  const canManage = useCurrentUser().hasPermission("user:manage");
  // Les cases cochées valent pour la vue affichée : changer de filtre, de tri ou de page les
  // décoche, pour ne jamais agir sur des comptes qu'on ne voit plus
  const viewKey = JSON.stringify([table.filters, table.sort, table.page]);
  const [selection, setSelection] = useState<{ viewKey: string; ids: string[] }>({
    viewKey,
    ids: [],
  });
  const selectedIds = selection.viewKey === viewKey ? selection.ids : [];
  const selectIds = (ids: string[]) => {
    setSelection({ viewKey, ids });
  };
  const filters = table.filters;
  const chips = chipsOf(filters);
  const advancedCount = chips.filter((chip) => chip.key !== "query").length;

  const columns: AdminTableColumn<AccountResponse>[] = [
    {
      key: "displayName",
      header: "Pseudonyme",
      isRequired: true,
      sortKey: SearchUsersSort.DISPLAY_NAME,
      render: (user) => (
        <span className="flex flex-col">
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="whitespace-nowrap">{user.displayName}</span>
            {user.isDemo && <DataBadge kind="demo" />}
          </span>
          <span className="text-xs font-normal whitespace-nowrap text-text-muted">
            {user.email ?? "—"}
          </span>
        </span>
      ),
    },
    {
      key: "roles",
      header: "Rôles",
      render: (user) => user.roles.map(roleLabel).join(", "),
    },
    {
      key: "status",
      header: "Statut",
      render: (user) => (
        <span className="inline-flex items-center gap-1">
          <StatusPill tone={user.status === "ACTIVE" ? "positive" : "neutral"}>
            {STATUS_LABELS[user.status] ?? user.status}
          </StatusPill>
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
      key: "manage",
      header: "Action",
      isRequired: true,
      render: (user) => (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Gérer ${user.displayName}`}
          icon={<Settings2 size={16} aria-hidden="true" />}
          onClick={() => {
            setOpenedUserId(user.id);
          }}
        >
          Gérer
        </Button>
      ),
    },
    {
      key: "totp",
      header: "2FA",
      render: (user) =>
        user.isTotpEnabled ? (
          <span className="inline-flex items-center gap-1 text-gain-text">
            <ShieldCheck size={14} aria-hidden="true" />
            Activée
          </span>
        ) : (
          <span className="text-text-muted">Désactivée</span>
        ),
    },
    {
      key: "lastLoginAt",
      header: "Dernière connexion",
      isNumeric: true,
      sortKey: SearchUsersSort.LAST_LOGIN,
      firstDirection: "DESC",
      render: (user) =>
        user.lastLoginAt === null ? (
          "jamais"
        ) : (
          <span className="whitespace-nowrap">{formatDateTime(user.lastLoginAt, timezone)}</span>
        ),
    },
    {
      key: "createdAt",
      header: "Créé le",
      isNumeric: true,
      sortKey: SearchUsersSort.CREATED,
      firstDirection: "DESC",
      // Le jour seul, l'heure au survol : le tableau tient à 1 280 px (EXT-243, jury)
      render: (user) => (
        <span title={formatDateTime(user.createdAt, timezone)}>
          {formatDayIn(user.createdAt, timezone)}
        </span>
      ),
    },
    {
      key: "accountType",
      header: "Type",
      render: (user) => ACCOUNT_TYPE_LABELS[user.accountType] ?? user.accountType,
    },
  ];

  return (
    // La liste des comptes et sa barre d'outils : l'objet principal (EXT-243, partie C)
    <div className="flex flex-col gap-4" data-primary>
      {/* Recherche, vues, colonnes, export et filtres avancés sur une seule ligne (EXT-242 B.4,
          EXT-243 partie C) : l'aide de la recherche derrière ⓘ, une indication courte dans le champ */}
      <FilterPanel
        activeCount={advancedCount}
        toolbar={
          <TableToolbar
            search={
              <>
                <TextField
                  label="Rechercher un compte"
                  type="search"
                  value={filters.query}
                  maxLength={100}
                  onChange={(event) => {
                    table.setFilters({ ...filters, query: event.target.value });
                  }}
                  placeholder="Pseudonyme, ou e-mail complet"
                  className="min-w-0 flex-1"
                />
                <span className="pb-1.5">
                  <CardHint
                    title="la recherche d'un compte"
                    text="Partie du pseudonyme, ou adresse e-mail complète : les e-mails sont chiffrés, une partie d'adresse ne se cherche pas."
                  />
                </span>
              </>
            }
            tools={
              <>
                <SavedViewsMenu
                  screen="ADMIN_USERS"
                  current={{ ...table.view }}
                  onApply={(state) => {
                    const view = parseTableView(state, USER_FILTERS_SCHEMA);
                    if (view !== null) {
                      table.apply(view);
                    }
                    return view !== null;
                  }}
                />
                <ColumnPicker
                  columns={columns}
                  visibleColumns={table.columns}
                  onChange={table.setColumns}
                />
                <ExportCsvButton
                  url={directory.exportUrl}
                  fileName="comptes-floorlight.csv"
                  itemLabels={{ one: "compte", other: "comptes" }}
                />
              </>
            }
          />
        }
      >
        <SelectField
          label="Type"
          value={filters.accountType}
          onChange={(event) => {
            table.setFilters({
              ...filters,
              accountType: known(SearchUsersAccountType, event.target.value),
            });
          }}
          options={[
            ANY,
            ...Object.values(SearchUsersAccountType).map((value) => ({
              value,
              label: ACCOUNT_TYPE_LABELS[value] ?? value,
            })),
          ]}
        />
        <SelectField
          label="Rôle"
          value={filters.role}
          onChange={(event) => {
            table.setFilters({ ...filters, role: known(SearchUsersRole, event.target.value) });
          }}
          options={[ANY, ...ALL_ROLES.map((role) => ({ value: role, label: roleLabel(role) }))]}
        />
        <SelectField
          label="Statut"
          value={filters.status}
          onChange={(event) => {
            table.setFilters({ ...filters, status: known(SearchUsersStatus, event.target.value) });
          }}
          options={[
            ANY,
            ...Object.values(SearchUsersStatus).map((value) => ({
              value,
              label: STATUS_LABELS[value] ?? value,
            })),
          ]}
        />
      </FilterPanel>
      <ActiveFilterChips
        filters={chips.map((chip) => ({
          key: chip.key,
          label: chip.label,
          onRemove: () => {
            table.setFilters(chip.without);
          },
        }))}
        onClearAll={() => {
          table.setFilters(NO_USER_FILTERS);
        }}
      />
      {filters.query.trim() === "" && (
        <p className="text-xs text-text-muted">
          Les comptes des tests automatiques sont masqués ; cherchez « Parcours » pour les voir.
        </p>
      )}
      {directory.isLoading && (
        <div aria-busy="true">
          <Skeleton className="h-64 w-full" />
        </div>
      )}
      {directory.error !== null && (
        <ErrorState
          message={toProblem(directory.error).detail}
          correlationId={toProblem(directory.error).correlationId}
          onRetry={directory.retry}
        />
      )}
      {!directory.isLoading && directory.error === null && (
        <>
          {canManage && (
            <UserBulkActions
              selected={directory.users.filter((user) => selectedIds.includes(user.id))}
              onClear={() => {
                selectIds([]);
              }}
            />
          )}
          <AdminTable
            caption="Comptes utilisateurs"
            columns={columns}
            visibleColumns={table.columns}
            rows={directory.users}
            getRowId={(user) => user.id}
            sort={table.sort}
            onSortChange={table.setSort}
            onOpenRow={(user) => {
              setOpenedUserId(user.id);
            }}
            isRefreshing={directory.isRefreshing}
            {...(canManage
              ? {
                  selection: {
                    selectedIds,
                    onChange: selectIds,
                    rowLabel: (user: AccountResponse) => `Sélectionner ${user.displayName}`,
                    pageLabel: `Sélectionner les ${String(directory.users.length)} comptes de la page`,
                  },
                }
              : {})}
            emptyState={
              <EmptyState
                title="Aucun compte ne correspond"
                description="Retirez un filtre, ou invitez un collaborateur."
              />
            }
          />
          <Pagination
            page={table.page}
            pageCount={directory.pageCount}
            totalCount={directory.totalCount}
            itemLabel="comptes"
            onPageChange={table.setPage}
          />
        </>
      )}
      <UserDetailPanel
        userId={openedUserId}
        onClose={() => {
          setOpenedUserId(null);
        }}
      />
    </div>
  );
}
