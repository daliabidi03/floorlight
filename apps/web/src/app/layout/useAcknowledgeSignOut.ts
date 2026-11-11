import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { useSessionStore } from "@/shared/lib/session-store";

/**
 * Une page publique ou de connexion est affichée : la déconnexion volontaire est terminée, et les
 * données de l'utilisateur sont oubliées (aucun écran protégé n'est plus affiché pour les relire).
 * Revenir ensuite sur un écran protégé renverra vers la connexion, comme pour toute session absente.
 */
export function useAcknowledgeSignOut() {
  const acknowledgeSignOut = useSessionStore((state) => state.acknowledgeSignOut);
  const sessionStatus = useSessionStore((state) => state.status);
  const queryClient = useQueryClient();
  useEffect(() => {
    if (sessionStatus === "signed-out" && acknowledgeSignOut()) {
      queryClient.clear();
    }
  }, [sessionStatus, acknowledgeSignOut, queryClient]);
}
