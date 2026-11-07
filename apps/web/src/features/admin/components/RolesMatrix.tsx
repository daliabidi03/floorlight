import { Check } from "lucide-react";

import { useListPermissions, useListRoles } from "@/shared/lib/api/generated/core-api";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

/**
 * Qui peut faire quoi (SEC-02) : chaque permission fine et les rôles qui la donnent. Un compte peut
 * cumuler plusieurs rôles ; ses permissions sont l'union de celles de ses rôles.
 */
export function RolesMatrix() {
  const roles = useListRoles();
  const permissions = useListPermissions();
  if (roles.isPending || permissions.isPending) {
    return (
      <div aria-busy="true">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (roles.data?.status !== 200 || permissions.data?.status !== 200) {
    return (
      <ErrorState
        message="Les rôles n'ont pas pu être chargés."
        onRetry={() => {
          void roles.refetch();
          void permissions.refetch();
        }}
      />
    );
  }
  const roleList = roles.data.data;
  const adminPermissionCount =
    roleList.find((role) => role.code === "ADMIN")?.permissions.length ?? 0;
  return (
    <div className="flex flex-col gap-3">
      <TakeawayLine>
        {roleList.length} rôles et {permissions.data.data.length} permissions fines ;
        l'administrateur en a {adminPermissionCount}. Chaque permission est vérifiée par le serveur
        à chaque appel.
      </TakeawayLine>
      <div
        role="group"
        aria-label="Permissions données par chaque rôle"
        tabIndex={0}
        className="max-h-[32rem] overflow-auto rounded-card border border-border"
      >
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Permissions données par chaque rôle</caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky top-0 bg-surface-2 px-4 py-2 text-left font-medium text-text-muted"
              >
                Permission
              </th>
              {roleList.map((role) => (
                <th
                  key={role.code}
                  scope="col"
                  className="sticky top-0 bg-surface-2 px-4 py-2 text-center font-medium text-text-muted"
                >
                  {role.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {permissions.data.data.map((permission) => (
              <tr key={permission.code} className="border-t border-border">
                <th scope="row" className="px-4 py-2 text-left font-normal">
                  <span className="font-numeric text-text">{permission.code}</span>
                  <span className="block text-xs text-text-muted">{permission.description}</span>
                </th>
                {roleList.map((role) => (
                  <td key={role.code} className="px-4 py-2 text-center">
                    {role.permissions.includes(permission.code) ? (
                      <>
                        <Check size={16} aria-hidden="true" className="inline text-gain" />
                        <span className="sr-only">oui</span>
                      </>
                    ) : (
                      <span className="sr-only">non</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
