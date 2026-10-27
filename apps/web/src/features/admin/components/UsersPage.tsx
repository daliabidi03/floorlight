import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Pagination } from "@/shared/ui/Pagination";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Tabs } from "@/shared/ui/Tabs";

import { useUserDirectory } from "../hooks/useUserDirectory";
import { InviteUserModal } from "./InviteUserModal";
import { RolesMatrix } from "./RolesMatrix";
import { UserFiltersBar } from "./UserFiltersBar";
import { UsersTable } from "./UsersTable";

/** Utilisateurs et rôles (ADM-01, SEC-02, CTX-01) : comptes collaborateurs et clients, rôles, permissions. */
export function UsersPage() {
  const { hasPermission } = useCurrentUser();
  const canManage = hasPermission("user:manage");
  const directory = useUserDirectory();

  const accounts = (
    <div className="flex flex-col gap-4">
      <UserFiltersBar onApply={directory.setFilters} />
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
          <UsersTable users={directory.users} canManage={canManage} />
          <Pagination
            page={directory.page}
            pageCount={directory.pageCount}
            totalCount={directory.totalCount}
            itemLabel="comptes"
            onPageChange={directory.setPage}
          />
        </>
      )}
    </div>
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl">Utilisateurs et rôles</h1>
          <p className="mt-2 text-text-muted">
            Comptes collaborateurs (invités) et clients (inscrits eux-mêmes), leurs rôles et leurs
            permissions. Chaque modification est inscrite au journal d'audit.
          </p>
        </div>
        {canManage && <InviteUserModal />}
      </header>
      <Tabs
        label="Utilisateurs et rôles"
        items={[
          { value: "comptes", label: "Comptes", content: accounts },
          { value: "roles", label: "Rôles et permissions", content: <RolesMatrix /> },
        ]}
      />
    </div>
  );
}
