import { useEffect } from "react";

import { refreshAccessToken } from "@/shared/lib/api/session-refresh";
import { type SessionStatus, useSessionStore } from "@/shared/lib/session-store";

/**
 * État de la session. Au premier affichage, la session est restaurée grâce au cookie de
 * rafraîchissement (le jeton d'accès, gardé en mémoire, a disparu avec le rechargement de la page).
 */
export function useSession(): SessionStatus {
  const status = useSessionStore((state) => state.status);
  useEffect(() => {
    if (status === "checking") {
      void refreshAccessToken();
    }
  }, [status]);
  return status;
}
