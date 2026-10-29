import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Pagination } from "@/shared/ui/Pagination";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useAuditLog } from "../hooks/useAuditLog";
import { AuditFiltersBar } from "./AuditFiltersBar";
import { AuditIntegrityCard } from "./AuditIntegrityCard";
import { AuditLogTable } from "./AuditLogTable";

/** Journal d'audit (SEC-07, EXT-07) : opérations importantes, chaînées par HMAC, vérifiables. */
export function AuditLogPage() {
  const { hasPermission } = useCurrentUser();
  const audit = useAuditLog();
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
      <AuditFiltersBar actions={audit.actions} onApply={audit.setFilters} />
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
          <AuditLogTable entries={audit.entries} />
          <Pagination
            page={audit.page}
            pageCount={audit.pageCount}
            totalCount={audit.totalCount}
            itemLabel="lignes"
            onPageChange={audit.setPage}
          />
        </>
      )}
    </div>
  );
}
