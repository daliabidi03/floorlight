import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";

import {
  type AuditLogEntryResponse,
  type SearchAuditLogsAction,
  type SearchAuditLogsParams,
  useListAuditActions,
  useSearchAuditLogs,
  useVerifyAuditLog,
} from "@/shared/lib/api/generated/core-api";

export const AUDIT_PAGE_SIZE = 50;

export interface AuditFilters {
  action: SearchAuditLogsAction | "";
  /** Dates au format AAAA-MM-JJ (champ date du navigateur), interprétées en UTC. */
  from: string;
  to: string;
  targetId: string;
}

export const NO_AUDIT_FILTERS: AuditFilters = { action: "", from: "", to: "", targetId: "" };

const ONE_DAY_MS = 86_400_000;

function toParams(filters: AuditFilters, page: number): SearchAuditLogsParams {
  return {
    page,
    size: AUDIT_PAGE_SIZE,
    ...(filters.action === "" ? {} : { action: filters.action }),
    ...(filters.from === "" ? {} : { from: new Date(`${filters.from}T00:00:00Z`).toISOString() }),
    // « jusqu'au 27/10 » inclut toute la journée du 27/10
    ...(filters.to === ""
      ? {}
      : { to: new Date(Date.parse(`${filters.to}T00:00:00Z`) + ONE_DAY_MS).toISOString() }),
    ...(filters.targetId.trim() === "" ? {} : { targetId: filters.targetId.trim() }),
  };
}

/** Journal d'audit (SEC-07) : lignes filtrées et paginées, actions connues, vérification (EXT-07). */
export function useAuditLog() {
  const [filters, setFiltersState] = useState<AuditFilters>(NO_AUDIT_FILTERS);
  const [page, setPage] = useState(0);
  const result = useSearchAuditLogs(toParams(filters, page), {
    query: { placeholderData: keepPreviousData },
  });
  const actions = useListAuditActions({ query: { staleTime: Infinity } });
  const verification = useVerifyAuditLog();
  const data = result.data?.status === 200 ? result.data.data : null;
  const entries: AuditLogEntryResponse[] = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  return {
    filters,
    setFilters: (next: AuditFilters) => {
      setFiltersState(next);
      setPage(0);
    },
    page,
    setPage,
    pageCount: Math.max(1, Math.ceil(totalCount / AUDIT_PAGE_SIZE)),
    entries,
    totalCount,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
    actions: actions.data?.status === 200 ? actions.data.data : [],
    verification,
  };
}
