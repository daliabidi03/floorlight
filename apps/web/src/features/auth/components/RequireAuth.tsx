import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";

import { useSession } from "../hooks/useSession";

/**
 * Garde des écrans connectés : sans session, retour à la connexion, puis à l'écran demandé une fois
 * connecté. Ce n'est qu'un confort d'affichage : chaque appel est vérifié par le serveur (SEC-06).
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const status = useSession();
  const location = useLocation();
  if (status === "checking") {
    return (
      <div
        aria-busy="true"
        className="flex min-h-screen items-center justify-center bg-bg text-text-muted"
      >
        <p role="status">Vérification de votre session…</p>
      </div>
    );
  }
  if (status === "signed-out") {
    // L'écran qui a fermé la session est en train d'en ouvrir un autre (accueil, connexion).
    return null;
  }
  if (status === "anonymous") {
    const redirection = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirection=${redirection}`} replace />;
  }
  return children;
}
