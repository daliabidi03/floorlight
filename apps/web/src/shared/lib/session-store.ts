import { create } from "zustand";

import { forgetSessionHint, rememberSessionHint } from "./session-hint";

/**
 * Session de l'utilisateur (ADR-005 §1). Le jeton d'accès reste en mémoire seulement : jamais dans
 * localStorage, où un script malveillant pourrait le lire. Après un rechargement de la page, il est
 * redemandé grâce au cookie HttpOnly de rafraîchissement.
 *
 * - « checking » : on ne sait pas encore (le renouvellement est en cours au chargement) ;
 * - « authenticated » : un jeton d'accès valide est en mémoire ;
 * - « anonymous » : pas de session (jamais connecté, déconnecté ou session expirée).
 */
export type SessionStatus = "checking" | "authenticated" | "anonymous";

interface SessionState {
  status: SessionStatus;
  accessToken: string | null;
  startSession: (accessToken: string) => void;
  endSession: () => void;
}

export const useSessionStore = create<SessionState>()((set) => ({
  status: "checking",
  accessToken: null,
  startSession: (accessToken) => {
    rememberSessionHint();
    set({ accessToken, status: "authenticated" });
  },
  endSession: () => {
    forgetSessionHint();
    set({ accessToken: null, status: "anonymous" });
  },
}));
