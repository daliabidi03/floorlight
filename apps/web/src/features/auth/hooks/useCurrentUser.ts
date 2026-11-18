import { type AccountResponse, useGetMyProfile } from "@/shared/lib/api/generated/core-api";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";
import { useSessionStore } from "@/shared/lib/session-store";

import { useStartupReads } from "./useStartupReads";

export interface CurrentUser {
  account: AccountResponse | null;
  isLoading: boolean;
  /**
   * Le profil n'a encore jamais répondu, ni compte ni erreur. Après une première réponse, une
   * relecture remet la requête en attente sans rien effacer de ce qui est affiché.
   */
  isAwaitingFirstAnswer: boolean;
  /** Profil impossible à lire (ex. trop de requêtes, plateforme injoignable) ; null sinon. */
  loadingProblem: ProblemDetails | null;
  reload: () => void;
  /**
   * Vrai si l'utilisateur a cette permission. L'interface s'en sert seulement pour masquer ce qui
   * est inutile : le serveur vérifie chaque appel lui-même (SEC-02).
   */
  hasPermission: (permission: string) => boolean;
}

/**
 * Compte de l'utilisateur connecté (pseudonyme, rôles, permissions), lu dans /api/v1/me. À
 * l'ouverture, il arrive avec le reste de l'ouverture (ADR-094) : le profil n'est lu seul que si
 * elle a échoué, ou plus tard, une fois périmé.
 */
export function useCurrentUser(): CurrentUser {
  const isAuthenticated = useSessionStore((state) => state.status === "authenticated");
  const { isSettled } = useStartupReads(isAuthenticated);
  const profile = useGetMyProfile({
    query: { enabled: isAuthenticated && isSettled, staleTime: 60_000 },
  });
  const account = isAuthenticated && profile.data?.status === 200 ? profile.data.data : null;
  return {
    account,
    isLoading: isAuthenticated && profile.isPending,
    isAwaitingFirstAnswer:
      isAuthenticated && profile.dataUpdatedAt === 0 && profile.errorUpdatedAt === 0,
    loadingProblem: isAuthenticated && profile.isError ? toProblem(profile.error) : null,
    reload: () => {
      void profile.refetch();
    },
    hasPermission: (permission) => account?.permissions.includes(permission) ?? false,
  };
}
