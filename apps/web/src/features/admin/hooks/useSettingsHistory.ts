import {
  SearchAuditLogsActionItem,
  SearchAuditLogsDirection,
  useSearchAuditLogs,
} from "@/shared/lib/api/generated/core-api";

/** Les actions d'audit des paramètres de simulation (market-engine, ADM-06). */
export const SETTINGS_ACTIONS: SearchAuditLogsActionItem[] = [
  SearchAuditLogsActionItem.SIMULATION_SETTINGS_CHANGED,
  SearchAuditLogsActionItem.SIMULATION_PARAMETERS_CHANGED,
  SearchAuditLogsActionItem.EXECUTION_PARAMETERS_CHANGED,
];
export const SETTINGS_HISTORY_SIZE = 20;

/**
 * Historique des modifications des paramètres de simulation (ADR-022 D11) : les dernières lignes
 * du journal d'audit chaîné, relues à chaque ouverture de l'onglet.
 */
export function useSettingsHistory() {
  const query = useSearchAuditLogs(
    {
      action: SETTINGS_ACTIONS,
      direction: SearchAuditLogsDirection.DESC,
      size: SETTINGS_HISTORY_SIZE,
    },
    { query: { staleTime: 0 } },
  );
  const page = query.data?.status === 200 ? query.data.data : null;
  return {
    entries: page?.items ?? null,
    totalCount: page?.totalCount ?? 0,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
