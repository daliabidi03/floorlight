import {
  useGetAccountsSummary,
  useGetDaliUsage,
  useSearchAuditLogs,
} from "@/shared/lib/api/generated/core-api";

/** Les dernières entrées du journal d'audit montrées sur le tableau de bord. */
const LATEST_AUDIT_ENTRIES = 5;

/**
 * Les lectures du tableau de bord de l'administration (EXT-127), en plus du pilotage existant :
 * les comptes par rôle et les nouveaux inscrits, les dernières entrées du journal d'audit, les
 * modèles de Dali et leur quota. Chacune garde son état.
 */
export function useAdminOverview() {
  const accounts = useGetAccountsSummary();
  const audit = useSearchAuditLogs({ page: 0, size: LATEST_AUDIT_ENTRIES, direction: "DESC" });
  const dali = useGetDaliUsage();
  return {
    accounts: accounts.data?.status === 200 ? accounts.data.data : null,
    accountsError: accounts.error,
    retryAccounts: () => void accounts.refetch(),
    audit: audit.data?.status === 200 ? audit.data.data.items : null,
    auditError: audit.error,
    retryAudit: () => void audit.refetch(),
    dali: dali.data?.status === 200 ? dali.data.data : null,
    daliError: dali.error,
    retryDali: () => void dali.refetch(),
  };
}
