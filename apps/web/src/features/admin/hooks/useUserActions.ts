import { useQueryClient } from "@tanstack/react-query";

import {
  useApplyUserBulkAction,
  useChangeUserRoles,
  useChangeUserStatus,
  useDeleteUser,
  useInviteUser,
  useRenameUser,
  useResendInvitation,
  useResetUserTotp,
  useRevokeUserSessions,
  useSendUserPasswordReset,
  useUnlockUser,
} from "@/shared/lib/api/generated/core-api";

/**
 * Actions d'administration sur un compte (ADM-01, EXT-27). Chacune est vérifiée par le serveur
 * (permission user:manage, règles du domaine, ADR-044) et inscrite au journal d'audit ; la liste, le
 * détail et le journal sont relus ensuite.
 */
export function useUserActions() {
  const queryClient = useQueryClient();
  // La liste, le détail du compte et son journal : tout ce qui commence par « /api/v1/admin/ ».
  // Après une suppression, ce qui concerne le compte supprimé n'est plus relu (le serveur
  // répondrait 404) : le panneau se ferme et ces données sont oubliées.
  const refreshList = (deletedUserId?: string) =>
    queryClient.invalidateQueries({
      predicate: (query) =>
        String(query.queryKey[0]).startsWith("/api/v1/admin/") &&
        (deletedUserId === undefined || !JSON.stringify(query.queryKey).includes(deletedUserId)),
    });
  const options = {
    mutation: {
      onSuccess: () => refreshList(),
    },
  };
  return {
    invite: useInviteUser(options),
    changeRoles: useChangeUserRoles(options),
    changeStatus: useChangeUserStatus(options),
    unlock: useUnlockUser(options),
    resetTotp: useResetUserTotp(options),
    resendInvitation: useResendInvitation(options),
    rename: useRenameUser(options),
    sendPasswordReset: useSendUserPasswordReset(options),
    revokeSessions: useRevokeUserSessions(options),
    deleteUser: useDeleteUser({
      mutation: {
        onSuccess: (_response, { userId }) => refreshList(userId),
      },
    }),
    applyBulkAction: useApplyUserBulkAction(options),
  };
}
