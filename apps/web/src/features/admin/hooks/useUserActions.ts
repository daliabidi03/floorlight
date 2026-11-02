import { useQueryClient } from "@tanstack/react-query";

import {
  useChangeUserRoles,
  useChangeUserStatus,
  useInviteUser,
  useResendInvitation,
  useResetUserTotp,
  useUnlockUser,
} from "@/shared/lib/api/generated/core-api";

/**
 * Actions d'administration sur un compte (ADM-01). Chacune est vérifiée par le serveur (permission
 * user:manage, règles du domaine) et inscrite au journal d'audit ; la liste, le détail et le
 * journal sont relus ensuite.
 */
export function useUserActions() {
  const queryClient = useQueryClient();
  // La liste, le détail du compte et son journal : tout ce qui commence par « /api/v1/admin/ »
  const refreshList = () =>
    queryClient.invalidateQueries({
      predicate: (query) => String(query.queryKey[0]).startsWith("/api/v1/admin/"),
    });
  const options = { mutation: { onSuccess: refreshList } };
  return {
    invite: useInviteUser(options),
    changeRoles: useChangeUserRoles(options),
    changeStatus: useChangeUserStatus(options),
    unlock: useUnlockUser(options),
    resetTotp: useResetUserTotp(options),
    resendInvitation: useResendInvitation(options),
  };
}
