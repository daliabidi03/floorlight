import type { ReactNode } from "react";

import { useSession } from "@/features/auth/hooks/useSession";

/** L'écran complet pour un utilisateur connecté, sa vue publique pour un visiteur (ADR-029 D1). */
export function SessionAwareScreen({
  signedIn,
  visitor,
}: {
  signedIn: ReactNode;
  visitor: ReactNode;
}) {
  return useSession() === "authenticated" ? signedIn : visitor;
}
