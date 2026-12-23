import { type ReactNode, useState } from "react";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { ROLE_LABELS } from "@/features/auth/utils/roles";
import {
  type AuditLogEntryResponse,
  SearchAuditLogsActionItem,
} from "@/shared/lib/api/generated/core-api";
import { formatDate, formatDateTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { parseTableView, useTableState } from "@/shared/lib/table-state";
import { AdminTable, type AdminTableColumn } from "@/shared/ui/AdminTable";
import { ActiveFilterChips } from "@/shared/ui/ActiveFilterChips";
import { ColumnPicker } from "@/shared/ui/ColumnPicker";
import { DateField } from "@/shared/ui/DateField";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { CardHint } from "@/shared/ui/CardHint";
import { FilterPanel } from "@/shared/ui/FilterPanel";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Pagination } from "@/shared/ui/Pagination";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TableToolbar } from "@/shared/ui/TableToolbar";
import { TextField } from "@/shared/ui/TextField";

import {
  AUDIT_DATE_SORT_KEY,
  AUDIT_FILTERS_SCHEMA,
  type AuditFilters,
  DEFAULT_AUDIT_VIEW,
  NO_AUDIT_FILTERS,
  useAuditLog,
} from "../hooks/useAuditLog";
import { auditDetailText } from "../utils/audit-details";
import { auditTargetIdLabel, auditTargetLabel } from "../utils/audit-targets";
import { AuditEntryPanel } from "./AuditEntryPanel";
import { AuditIntegrityCard } from "./AuditIntegrityCard";
import { ExportCsvButton } from "./ExportCsvButton";
import { SavedViewsMenu } from "./SavedViewsMenu";
import { isLongIdentifier } from "../utils/identifiers";
import { ShortIdentifier } from "./ShortIdentifier";

const HASH_PREVIEW_LENGTH = 12;

function actorOf(entry: AuditLogEntryResponse): string {
  if (entry.actorId === null) {
    return "Visiteur anonyme";
  }
  const name = entry.actorDisplayName ?? "Compte inconnu";
  // Le rôle après le nom, sauf s'il y est déjà : plus de « Analyste (démo) (Analyste) » (EXT-242)
  const roles = entry.actorRoles
    .map((role) => ROLE_LABELS[role] ?? role)
    .filter((role) => !name.toLocaleLowerCase("fr").includes(role.toLocaleLowerCase("fr")))
    .join(", ");
  return roles === "" ? name : `${name} · ${roles}`;
}

function targetOf(entry: AuditLogEntryResponse): ReactNode {
  if (entry.targetType === null || entry.targetType === "") {
    return "—";
  }
  if (entry.targetDisplayName !== null) {
    return entry.targetDisplayName;
  }
  const label = auditTargetLabel(entry.targetType);
  const id = entry.targetId;
  // Un identifiant long (UUID) raccourci, avec « Copier » : jamais l'identifiant entier (EXT-242)
  if (id !== null && isLongIdentifier(id)) {
    return (
      <span className="inline-flex flex-wrap items-center gap-1">
        {label} <ShortIdentifier value={id} label={label} />
      </span>
    );
  }
  return `${label} ${auditTargetIdLabel(entry.targetType, id)}`.trim();
}

function actionOf(value: string): SearchAuditLogsActionItem | "" {
  return Object.values(SearchAuditLogsActionItem).find((action) => action === value) ?? "";
}

/**
 * Journal d'audit (SEC-07, EXT-07 ; refonte 2 ADR-022 D11) : recherche globale, filtres avancés
 * repliables et en pastilles, vues enregistrées, colonnes choisies, tri par date et pagination par
 * le serveur, export CSV, détail d'une ligne dans un panneau latéral ; vérification de la chaîne.
 */
export function AuditLogPage() {
  const { hasPermission } = useCurrentUser();
  const timezone = usePreferencesStore((state) => state.timezone);
  const table = useTableState<AuditFilters>(DEFAULT_AUDIT_VIEW);
  const audit = useAuditLog(table.filters, table.sort, table.page);
  const [openedEntry, setOpenedEntry] = useState<AuditLogEntryResponse | null>(null);
  const filters = table.filters;
  const actionLabels = new Map(audit.actions.map((action) => [action.code, action.label]));

  const chips: { key: string; label: string; without: AuditFilters }[] = [
    ...(filters.query.trim() === ""
      ? []
      : [
          {
            key: "query",
            label: `« ${filters.query.trim()} »`,
            without: { ...filters, query: "" },
          },
        ]),
    ...(filters.action === ""
      ? []
      : [
          {
            key: "action",
            label: actionLabels.get(filters.action) ?? filters.action,
            without: { ...filters, action: "" as const },
          },
        ]),
    ...(filters.from === ""
      ? []
      : [
          {
            key: "from",
            label: `Depuis le ${formatDate(filters.from)}`,
            without: { ...filters, from: "" },
          },
        ]),
    ...(filters.to === ""
      ? []
      : [
          {
            key: "to",
            label: `Jusqu'au ${formatDate(filters.to)}`,
            without: { ...filters, to: "" },
          },
        ]),
    ...(filters.targetId.trim() === ""
      ? []
      : [
          {
            key: "targetId",
            label: `Cible ${filters.targetId.trim()}`,
            without: { ...filters, targetId: "" },
          },
        ]),
  ];

  const columns: AdminTableColumn<AuditLogEntryResponse>[] = [
    { key: "action", header: "Événement", isRequired: true, render: (entry) => entry.actionLabel },
    { key: "actor", header: "Acteur", render: actorOf },
    {
      key: "occurredAt",
      header: "Date",
      isNumeric: true,
      sortKey: AUDIT_DATE_SORT_KEY,
      firstDirection: "DESC",
      // La date sur une ligne (jury, EXT-242)
      render: (entry) => (
        <span className="whitespace-nowrap">{formatDateTime(entry.occurredAt, timezone)}</span>
      ),
    },
    { key: "target", header: "Cible", render: targetOf },
    {
      key: "details",
      header: "Détails",
      render: (entry) => (
        <span className="text-text-muted">
          {Object.entries(entry.details)
            .map(([name, value]) => auditDetailText(name, value))
            .join(" · ") || "—"}
        </span>
      ),
    },
    { key: "id", header: "N°", isNumeric: true, render: (entry) => entry.id },
    {
      key: "hash",
      header: "Empreinte",
      isNumeric: true,
      render: (entry) => (
        <span title={entry.hash}>{entry.hash.slice(0, HASH_PREVIEW_LENGTH)}…</span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Journal d'audit"
        description={
          <>
            Connexions, changements de rôles, actions d'administration… Le journal est en ajout seul
            : la base refuse toute modification, et la chaîne d'empreintes révèle une altération
            faite en la contournant.
          </>
        }
      />
      <AuditIntegrityCard
        verification={audit.verification}
        canVerify={hasPermission("audit:verify")}
      />
      {/* Le journal et sa barre d'outils : l'objet principal (EXT-243, partie C) */}
      <div className="flex min-w-0 flex-col gap-6" data-primary>
        {/* Une ligne d'outils, filtres avancés compris (EXT-242 B.4, EXT-243 partie C) : ce que la
          recherche lit, derrière ⓘ */}
        <FilterPanel
          activeCount={chips.filter((chip) => chip.key !== "query").length}
          toolbar={
            <TableToolbar
              search={
                <>
                  <TextField
                    label="Rechercher"
                    type="search"
                    value={filters.query}
                    maxLength={100}
                    onChange={(event) => {
                      table.setFilters({ ...filters, query: event.target.value });
                    }}
                    placeholder="Action, acteur, cible…"
                    className="min-w-0 flex-1"
                  />
                  <span className="pb-1.5">
                    <CardHint
                      title="la recherche du journal"
                      text="Action, pseudonyme de l'acteur, détail, cible ou identifiant de corrélation."
                    />
                  </span>
                </>
              }
              tools={
                <>
                  <SavedViewsMenu
                    screen="ADMIN_AUDIT"
                    current={{ ...table.view }}
                    onApply={(state) => {
                      const view = parseTableView(state, AUDIT_FILTERS_SCHEMA);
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
                    url={audit.exportUrl}
                    fileName="journal-d-audit-floorlight.csv"
                    itemLabels={{ one: "ligne", other: "lignes" }}
                  />
                </>
              }
            />
          }
        >
          <SelectField
            label="Action"
            value={filters.action}
            onChange={(event) => {
              table.setFilters({ ...filters, action: actionOf(event.target.value) });
            }}
            options={[
              { value: "", label: "Toutes les actions" },
              ...audit.actions.map((action) => ({ value: action.code, label: action.label })),
            ]}
          />
          <DateField
            label="Du (UTC)"
            value={filters.from}
            onValueChange={(from) => {
              table.setFilters({ ...filters, from });
            }}
          />
          <DateField
            label="Au (UTC, inclus)"
            value={filters.to}
            onValueChange={(to) => {
              table.setFilters({ ...filters, to });
            }}
          />
          <TextField
            label="Identifiant de la cible"
            value={filters.targetId}
            maxLength={100}
            onChange={(event) => {
              table.setFilters({ ...filters, targetId: event.target.value });
            }}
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
            table.setFilters(NO_AUDIT_FILTERS);
          }}
        />
        {audit.isLoading && (
          <div aria-busy="true">
            <Skeleton className="h-64 w-full" />
          </div>
        )}
        {audit.error !== null && (
          <ErrorState
            message={toProblem(audit.error).detail}
            correlationId={toProblem(audit.error).correlationId}
            onRetry={audit.retry}
          />
        )}
        {!audit.isLoading && audit.error === null && (
          <>
            <AdminTable
              caption="Journal d'audit"
              columns={columns}
              visibleColumns={table.columns}
              rows={audit.entries}
              getRowId={(entry) => String(entry.id)}
              sort={table.sort}
              onSortChange={table.setSort}
              onOpenRow={setOpenedEntry}
              isRefreshing={audit.isRefreshing}
              emptyState={
                <EmptyState
                  title="Aucune ligne"
                  description="Aucune opération ne correspond à ces filtres : élargissez la période ou retirez un filtre."
                />
              }
            />
            <Pagination
              page={table.page}
              pageCount={audit.pageCount}
              totalCount={audit.totalCount}
              itemLabel="lignes"
              onPageChange={table.setPage}
            />
          </>
        )}
      </div>
      <AuditEntryPanel
        entry={openedEntry}
        onClose={() => {
          setOpenedEntry(null);
        }}
      />
    </div>
  );
}
