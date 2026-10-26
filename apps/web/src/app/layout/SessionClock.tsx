import { Clock } from "lucide-react";
import { useEffect, useState } from "react";

import { formatTime } from "@/shared/i18n/format";

const ONE_SECOND_MS = 1000;

/**
 * Horloge de séance (docs/02 §4) : heure locale, état du marché et mode des données.
 * L'état du marché et le mode arrivent avec le moteur de marché (Phase 3) : en attendant,
 * l'horloge le dit clairement au lieu d'afficher une valeur inventée.
 */
export function SessionClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, ONE_SECOND_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div role="group" aria-label="Horloge de séance" className="flex items-center gap-3 text-sm">
      <Clock size={16} aria-hidden="true" className="text-text-muted" />
      <time dateTime={now.toISOString()} className="font-numeric text-text">
        {formatTime(now)}
      </time>
      <span className="text-text-muted">Marché : non connecté</span>
      <span className="hidden text-text-muted md:inline">
        Données : moteur de marché en Phase 3
      </span>
    </div>
  );
}
