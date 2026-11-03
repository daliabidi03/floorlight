import { SessionPending } from "@/features/auth/components/SessionPending";
import { useSession } from "@/features/auth/hooks/useSession";

import { AppShell } from "./AppShell";
import { PublicLayout } from "./PublicLayout";

/**
 * Cadre d'une adresse ouverte à tous (ADR-029 D1) : celui de l'application pour un utilisateur
 * connecté, celui des pages publiques pour un visiteur. Un lien partagé marche pour les deux.
 */
export function SessionAwareLayout() {
  const status = useSession();
  if (status === "checking") {
    return <SessionPending message="Vérification de votre session…" />;
  }
  return status === "authenticated" ? <AppShell /> : <PublicLayout />;
}
