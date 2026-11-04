import { useNavigate } from "react-router";

import { useLogout as useLogoutRequest } from "@/shared/lib/api/generated/core-api";
import { useSessionStore } from "@/shared/lib/session-store";

/**
 * Déconnexion : la session est révoquée côté serveur (cookie effacé), puis tout ce que l'interface
 * avait chargé pour cet utilisateur est oublié.
 */
export function useLogout(): { logout: () => void; isPending: boolean } {
  const navigate = useNavigate();
  const signOut = useSessionStore((state) => state.signOut);
  const request = useLogoutRequest();

  /**
   * Fermer la session d'abord : la garde des écrans protégés retire aussitôt l'écran quitté, qui ne
   * relit plus rien (« signed-out » n'ajoute aucune redirection). Puis aller à la connexion ; les
   * données chargées sont oubliées quand elle s'affiche (`PublicLayout`). Dans l'ordre inverse,
   * l'écran quitté, encore affiché pendant la navigation, relisait ses données sans jeton (401,
   * constaté en CI le 04/11/2026).
   */
  function finish() {
    signOut();
    void navigate("/login", { replace: true });
  }

  return {
    logout: () => {
      // Même si le serveur ne répond pas, la session locale est fermée.
      request.mutate(undefined, { onSettled: finish });
    },
    isPending: request.isPending,
  };
}
