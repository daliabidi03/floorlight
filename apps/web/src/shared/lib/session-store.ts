import { create } from "zustand";

import { forgetSessionHint, rememberSessionHint } from "./session-hint";

/**
 * Session de l'utilisateur (ADR-005 §1). Le jeton d'accès reste en mémoire seulement : jamais dans
 * localStorage, où un script malveillant pourrait le lire. Après un rechargement de la page, il est
 * redemandé grâce au cookie HttpOnly de rafraîchissement.
 *
 * - « checking » : on ne sait pas encore (le renouvellement est en cours au chargement) ;
 * - « authenticated » : un jeton d'accès valide est en mémoire ;
 * - « anonymous » : pas de session (jamais connecté, ou session expirée) ;
 * - « signed-out » : l'utilisateur vient de fermer sa session lui-même (déconnexion, suppression
 *   du compte). L'écran qui l'a fermée choisit la destination : les gardes des écrans protégés
 *   n'ajoutent aucune redirection. Dès qu'une page publique s'affiche, l'état devient « anonymous ».
 */
export type SessionStatus = "checking" | "authenticated" | "anonymous" | "signed-out";

interface SessionState {
  status: SessionStatus;
  accessToken: string | null;
  startSession: (accessToken: string) => void;
  /** Session expirée ou refusée par le serveur. */
  endSession: () => void;
  /**
   * Serveur sans réponse (plateforme injoignable, requête interrompue par un rechargement) : pas
   * de jeton en mémoire, mais l'indice de session reste, pour redemander la session ensuite.
   */
  suspendSession: () => void;
  /** Session fermée par l'utilisateur. */
  signOut: () => void;
  /**
   * Une page publique est affichée : la fermeture volontaire est terminée. Rend vrai si une
   * fermeture vient d'être terminée (les données de l'utilisateur sont alors à oublier).
   */
  acknowledgeSignOut: () => boolean;
}

export const useSessionStore = create<SessionState>()((set, get) => ({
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
  suspendSession: () => {
    set({ accessToken: null, status: "anonymous" });
  },
  signOut: () => {
    forgetSessionHint();
    set({ accessToken: null, status: "signed-out" });
  },
  acknowledgeSignOut: () => {
    if (get().status !== "signed-out") {
      return false;
    }
    set({ status: "anonymous" });
    return true;
  },
}));
