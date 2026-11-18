import { QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";

import { PreferencesSync } from "@/features/profile/components/PreferencesSync";
import { createBrowserQueryClient } from "@/shared/lib/query-client";
import { useRealtimeConnection } from "@/shared/lib/realtime/use-realtime-connection";
import { MotionProvider } from "@/shared/ui/motion/MotionProvider";
import { Toaster } from "@/shared/ui/Toaster";

/**
 * Une seule connexion temps réel (WebSocket) pour toute la session, ouverte à la connexion et
 * fermée à la déconnexion : changer de page, même d'une page publique à l'application, ne la
 * coupe jamais (une coupure au milieu de son ouverture laissait un avertissement en console).
 */
function RealtimeConnection() {
  useRealtimeConnection();
  return null;
}

/** Fournisseurs globaux : cache des requêtes (TanStack Query), système de mouvement et notifications. */
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createBrowserQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <MotionProvider>
        <RealtimeConnection />
        <PreferencesSync />
        {children}
        <Toaster />
      </MotionProvider>
    </QueryClientProvider>
  );
}
