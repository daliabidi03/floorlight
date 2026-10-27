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
  const signOut = useSessionStore((state) => state.signOut);
  const request = useLogoutRequest();

  /**
   * Aller à la connexion, puis oublier la session et les données chargées. Une session fermée par
   * l'utilisateur (« signed-out ») ne déclenche pas la garde de l'écran quitté : pas de redirection
   * ajoutée, quel que soit l'ordre dans lequel React affiche ces changements.
   */
  function finish() {
    void Promise.resolve(navigate("/login", { replace: true })).then(() => {
      signOut();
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
