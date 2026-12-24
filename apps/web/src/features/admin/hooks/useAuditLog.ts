import { keepPreviousData } from "@tanstack/react-query";
import { z } from "zod";

import {
  type AuditLogEntryResponse,
  type ExportAuditLogsParams,
  getExportAuditLogsUrl,
  SearchAuditLogsActionItem,
  type SearchAuditLogsParams,
  useListAuditActions,
  useSearchAuditLogs,
  useVerifyAuditLog,
} from "@/shared/lib/api/generated/core-api";
import type { TableSort, TableView } from "@/shared/lib/table-state";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

export const AUDIT_PAGE_SIZE = 50;
/** Le texte cherché part au serveur 250 ms après la dernière touche. */
const TEXT_DELAY_MS = 250;
const ONE_DAY_MS = 86_400_000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export interface AuditFilters {
  /** Recherche globale : action, acteur, détails, cible, corrélation (ADR-022 D11). */
  query: string;
  action: SearchAuditLogsActionItem | "";
  /** Dates au format AAAA-MM-JJ (champ date du navigateur), interprétées en UTC. */
  from: string;
  to: string;
  targetId: string;
}

export const NO_AUDIT_FILTERS: AuditFilters = {
  query: "",
  action: "",
  from: "",
  to: "",
  targetId: "",
};

export const AUDIT_FILTERS_SCHEMA: z.ZodType<AuditFilters> = z.object({
  query: z.string().max(100),
  action: z.enum([...Object.values(SearchAuditLogsActionItem), ""]),
  from: z.union([z.string().regex(DAY), z.literal("")]),
  to: z.union([z.string().regex(DAY), z.literal("")]),
  targetId: z.string().max(100),
});

/** Le journal ne se trie que par date (son ordre de chaîne) : la clé du tri est fixe. */
export const AUDIT_DATE_SORT_KEY = "occurredAt";

export const AUDIT_COLUMNS = ["id", "occurredAt", "action", "actor", "target", "details", "hash"];

export const DEFAULT_AUDIT_VIEW: TableView<AuditFilters> = {
  filters: NO_AUDIT_FILTERS,
  sort: { key: AUDIT_DATE_SORT_KEY, direction: "DESC" },
  // Le numéro et l'empreinte sont dans le détail d'une ligne ; « Colonnes » les rend au tableau
  columns: AUDIT_COLUMNS.filter((column) => column !== "id" && column !== "hash"),
};

function exportParamsOf(filters: AuditFilters, sort: TableSort): ExportAuditLogsParams {
  return {
    ...(filters.query.trim() === "" ? {} : { query: filters.query.trim() }),
    ...(filters.action === "" ? {} : { action: [filters.action] }),
    ...(filters.from === "" ? {} : { from: new Date(`${filters.from}T00:00:00Z`).toISOString() }),
    // « jusqu'au 27/10 » inclut toute la journée du 27/10
    ...(filters.to === ""
      ? {}
      : { to: new Date(Date.parse(`${filters.to}T00:00:00Z`) + ONE_DAY_MS).toISOString() }),
    ...(filters.targetId.trim() === "" ? {} : { targetId: filters.targetId.trim() }),
    direction: sort.direction,
  };
}

/**
 * Journal d'audit (SEC-07) : lignes filtrées, triées par date et paginées par le serveur, actions
 * connues, vérification de la chaîne (EXT-07), export CSV de toutes les lignes filtrées.
 */
export function useAuditLog(filters: AuditFilters, sort: TableSort, page: number) {
  const query = useDebouncedValue(filters.query, TEXT_DELAY_MS);
  const exportParams = exportParamsOf({ ...filters, query }, sort);
  const params: SearchAuditLogsParams = { ...exportParams, page, size: AUDIT_PAGE_SIZE };
  const result = useSearchAuditLogs(params, { query: { placeholderData: keepPreviousData } });
  const actions = useListAuditActions({ query: { staleTime: Infinity } });
  const verification = useVerifyAuditLog();
  const data = result.data?.status === 200 ? result.data.data : null;
  const entries: AuditLogEntryResponse[] = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  return {
    entries,
    totalCount,
    pageCount: Math.max(1, Math.ceil(totalCount / AUDIT_PAGE_SIZE)),
    isLoading: result.isPending,
    isRefreshing: result.isPlaceholderData,
    error: result.error,
    retry: () => void result.refetch(),
    actions: actions.data?.status === 200 ? actions.data.data : [],
    verification,
    exportUrl: getExportAuditLogsUrl(exportParams),
  };
}
