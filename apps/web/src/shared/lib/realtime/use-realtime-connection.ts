import { useEffect } from "react";

import { useSessionStore } from "../session-store";
import { startRealtime, stopRealtime } from "./realtime-client";

/** Connexion temps réel ouverte tant que la session est ouverte (cadre de l'application connectée). */
export function useRealtimeConnection(): void {
  const isAuthenticated = useSessionStore((state) => state.status === "authenticated");
  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }
    startRealtime();
    return () => {
      stopRealtime();
    };
  }, [isAuthenticated]);
}
