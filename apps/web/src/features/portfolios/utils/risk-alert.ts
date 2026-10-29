import { formatDateTime } from "@/shared/i18n/format";
import type {
  RiskAlertResponse,
  RiskAlertResponseCause,
} from "@/shared/lib/api/generated/core-api";

/** Ce qui a fait dépasser la limite, à l'ouverture de l'alerte. */
export const ALERT_CAUSE_LABELS: Record<RiskAlertResponseCause, string> = {
  AFTER_TRADE: "après un ordre",
  MARKET_MOVE: "par l'évolution des cours",
  LIMIT_CHANGE: "après un changement de limites",
};

/** « Seuil de blocage dépassé », « Seuil d'avertissement dépassé », « Refermée ». */
export function alertHeading(alert: RiskAlertResponse): string {
  if (!alert.isOpen) {
    return "Refermée";
  }
  return alert.severity === "BLOCK" ? "Seuil de blocage dépassé" : "Seuil d'avertissement dépassé";
}

/** « Ouverte le 28/10/2026 14:05 par l'évolution des cours · contrôlée le … » */
export function alertTimeline(alert: RiskAlertResponse): string {
  const opened = `Ouverte le ${formatDateTime(alert.openedAt)} ${ALERT_CAUSE_LABELS[alert.cause]}`;
  if (alert.resolvedAt !== null) {
    return `${opened} · refermée le ${formatDateTime(alert.resolvedAt)}`;
  }
  return `${opened} · contrôlée le ${formatDateTime(alert.checkedAt)}`;
}

/** Phrase « À retenir » : combien de limites sont dépassées en ce moment. */
export function alertsTakeaway(alerts: RiskAlertResponse[]): string {
  const open = alerts.filter((alert) => alert.isOpen);
  if (open.length === 0) {
    return "toutes les alertes sont refermées : les limites du portefeuille sont de nouveau respectées.";
  }
  const blocking = open.filter((alert) => alert.severity === "BLOCK").length;
  const count =
    open.length === 1 ? "une limite est dépassée" : `${String(open.length)} limites sont dépassées`;
  const consequence =
    blocking === 0
      ? "aucune ne bloque vos ordres (seuils d'avertissement), mais votre portefeuille s'écarte de ce que vous aviez fixé."
      : "un achat qui alourdirait une part au-delà de son seuil de blocage sera refusé tant qu'elle dépasse.";
  return `${count} en ce moment ; ${consequence}`;
}
