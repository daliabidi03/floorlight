import { BellRing } from "lucide-react";
import { Link } from "react-router";

import { usePriceAlerts } from "@/features/notifications/hooks/usePriceAlerts";
import { formatPlainNumber } from "@/shared/i18n/format";

/**
 * La puce « alertes » de la barre du haut (EXT-89) : le nombre d'alertes de prix qui attendent leur
 * seuil (EXT-53), lu dans l'API ; elle mène à la page où on les gère. Rien tant qu'il n'y en a pas.
 */
export function AlertsChip() {
  const { alerts } = usePriceAlerts();
  const waiting = (alerts ?? []).filter((alert) => alert.triggeredAt === null).length;
  if (waiting === 0) {
    return null;
  }
  const noun = waiting > 1 ? "alertes" : "alerte";
  // Le nom accessible est le texte de la puce : il commence par ce qui est visible (WCAG 2.5.3)
  return (
    <Link
      to="/notifications"
      title={`${formatPlainNumber(waiting)} ${noun} de prix en attente`}
      className="topbar-chip max-sm:hidden"
    >
      <BellRing size={14} aria-hidden="true" className="text-accent" />
      <span className="font-numeric">{formatPlainNumber(waiting)}</span>{" "}
      <span className="max-lg:sr-only">{noun}</span>{" "}
      <span className="sr-only">de prix en attente</span>
    </Link>
  );
}
