import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Tabs } from "@/shared/ui/Tabs";

import { InviteUserModal } from "./InviteUserModal";
import { RolesMatrix } from "./RolesMatrix";
import { UsersAccountsTab } from "./UsersAccountsTab";

/** Utilisateurs et rôles (ADM-01, SEC-02, CTX-01) : comptes collaborateurs et clients, rôles, permissions. */
export function UsersPage() {
  const { hasPermission } = useCurrentUser();
  const canManage = hasPermission("user:manage");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Utilisateurs et rôles"
        description={
          <>
            Comptes collaborateurs (invités) et clients (inscrits eux-mêmes), leurs rôles et leurs
            permissions. Chaque modification est inscrite au journal d'audit.
          </>
        }
        actions={<>{canManage && <InviteUserModal />}</>}
      />
      <Tabs
        label="Utilisateurs et rôles"
        items={[
          { value: "comptes", label: "Comptes", content: <UsersAccountsTab /> },
          { value: "roles", label: "Rôles et permissions", content: <RolesMatrix /> },
        ]}
      />
    </div>
  );
}
