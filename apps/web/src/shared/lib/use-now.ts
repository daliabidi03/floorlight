import { useEffect, useState } from "react";

/**
 * L'heure du moment, relue à intervalle régulier (une horloge, une carte jour et nuit). Un seul
 * rendu par intervalle : une minute suffit pour la position du soleil ou une heure locale.
 */
export function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, intervalMs);
    return () => {
      window.clearInterval(timer);
    };
  }, [intervalMs]);
  return now;
}
