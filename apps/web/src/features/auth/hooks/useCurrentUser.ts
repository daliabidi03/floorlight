import { type AccountResponse, useGetMyProfile } from "@/shared/lib/api/generated/core-api";
import { useSessionStore } from "@/shared/lib/session-store";

export interface CurrentUser {
  account: AccountResponse | null;
  isLoading: boolean;
  /**
   * Vrai si l'utilisateur a cette permission. L'interface s'en sert seulement pour masquer ce qui
   * est inutile : le serveur vérifie chaque appel lui-même (SEC-02).
   */
  hasPermission: (permission: string) => boolean;
}

/** Compte de l'utilisateur connecté (pseudonyme, rôles, permissions), lu dans /api/v1/me. */
export function useCurrentUser(): CurrentUser {
  const isAuthenticated = useSessionStore((state) => state.status === "authenticated");
  const profile = useGetMyProfile({ query: { enabled: isAuthenticated, staleTime: 60_000 } });
  const account = isAuthenticated && profile.data?.status === 200 ? profile.data.data : null;
  return {
    account,
    isLoading: isAuthenticated && profile.isPending,
    hasPermission: (permission) => account?.permissions.includes(permission) ?? false,
  };
}
