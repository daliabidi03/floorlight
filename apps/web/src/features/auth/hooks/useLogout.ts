import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";

import { useLogout as useLogoutRequest } from "@/shared/lib/api/generated/core-api";
import { useSessionStore } from "@/shared/lib/session-store";

/**
 * Déconnexion : la session est révoquée côté serveur (cookie effacé), puis tout ce que l'interface
 * avait chargé pour cet utilisateur est oublié.
 */
export function useLogout(): { logout: () => void; isPending: boolean } {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const endSession = useSessionStore((state) => state.endSession);
  const request = useLogoutRequest();

  /** D'abord quitter l'écran protégé, puis oublier la session et les données chargées. */
  function finish() {
    void Promise.resolve(navigate("/login", { replace: true })).then(() => {
      endSession();
      queryClient.clear();
    });
  }

  return {
    logout: () => {
      // Même si le serveur ne répond pas, la session locale est fermée.
      request.mutate(undefined, { onSettled: finish });
    },
    isPending: request.isPending,
  };
}
