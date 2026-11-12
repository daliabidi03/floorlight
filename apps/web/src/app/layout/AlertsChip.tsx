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
  const label = `${formatPlainNumber(waiting)} alerte${waiting > 1 ? "s" : ""} de prix en attente`;
  return (
    <Link
      to="/notifications"
      aria-label={label}
      title={label}
      className="topbar-chip max-sm:hidden"
    >
      <BellRing size={14} aria-hidden="true" className="text-accent" />
      <span className="font-numeric">{formatPlainNumber(waiting)}</span>
      <span className="max-lg:sr-only">alertes</span>
    </Link>
  );
}
