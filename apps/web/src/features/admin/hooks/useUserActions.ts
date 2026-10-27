import { useQueryClient } from "@tanstack/react-query";

import {
  getSearchUsersQueryKey,
  useChangeUserRoles,
  useChangeUserStatus,
  useInviteUser,
  useResendInvitation,
  useResetUserTotp,
  useUnlockUser,
} from "@/shared/lib/api/generated/core-api";

/**
 * Actions d'administration sur un compte (ADM-01). Chacune est vérifiée par le serveur (permission
 * user:manage, règles du domaine) et inscrite au journal d'audit ; la liste est rafraîchie ensuite.
 */
export function useUserActions() {
  const queryClient = useQueryClient();
  const refreshList = () => queryClient.invalidateQueries({ queryKey: getSearchUsersQueryKey() });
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
