import type { NotificationResponseType } from "@/shared/lib/api/generated/core-api";

/** Le nom de chaque type, pour les filtres (EXT-53) ; le serveur donne le même dans `typeLabel`. */
export const NOTIFICATION_TYPE_LABELS: Record<NotificationResponseType, string> = {
  ORDER_EXECUTED: "Ordre exécuté",
  ORDER_REJECTED: "Ordre rejeté",
  ORDER_SUSPENDED: "Ordre suspendu",
  STOP_TRIGGERED: "Stop déclenché",
  PRICE_ALERT: "Alerte de prix",
  JOB_FINISHED: "Calcul terminé",
  GAME_LEVEL: "Salle des jeux",
  COMPETITION_RESULT: "Résultat de concours",
  SECURITY: "Sécurité du compte",
  ANNOUNCEMENT: "Annonce",
};

export const NOTIFICATION_TYPES = Object.keys(
  NOTIFICATION_TYPE_LABELS,
) as NotificationResponseType[];

export function isNotificationType(value: string): value is NotificationResponseType {
  return value in NOTIFICATION_TYPE_LABELS;
}

/** « 9+ » au-delà de 9 : la pastille garde sa taille. */
export function badgeOf(unreadCount: number): string {
  return unreadCount > 9 ? "9+" : String(unreadCount);
}

/** Le nom du bouton, avec le nombre de non lues : c'est lui que lit un lecteur d'écran. */
export function bellLabelOf(unreadCount: number): string {
  if (unreadCount === 0) {
    return "Notifications : aucune non lue";
  }
  return `Notifications : ${String(unreadCount)} non ${unreadCount === 1 ? "lue" : "lues"}`;
}
