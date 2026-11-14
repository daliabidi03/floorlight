import { NAV_ART, type NavArt } from "@/app/layout/nav-art";
import type {
  NotificationResponse,
  NotificationResponseType,
} from "@/shared/lib/api/generated/core-api";
import { formatClock, isoDayIn } from "@/shared/i18n/format";

/** Le module de chaque notification, avec l'image de son entrée dans la barre latérale (EXT-101). */
const MODULES: Record<NotificationResponseType, { label: string; art: NavArt | undefined }> = {
  ORDER_EXECUTED: { label: "Trader", art: NAV_ART["/trade"] },
  ORDER_REJECTED: { label: "Trader", art: NAV_ART["/trade"] },
  STOP_TRIGGERED: { label: "Trader", art: NAV_ART["/trade"] },
  PRICE_ALERT: { label: "Marchés", art: NAV_ART["/markets"] },
  JOB_FINISHED: { label: "Mes analyses", art: NAV_ART["/my-analyses"] },
  GAME_LEVEL: { label: "Salle des jeux", art: NAV_ART["/game-room"] },
  COMPETITION_RESULT: { label: "Arène", art: NAV_ART["/arena"] },
  SECURITY: { label: "Sécurité", art: NAV_ART["/admin/users"] },
  ANNOUNCEMENT: { label: "Annonces", art: NAV_ART["/admin/announcements"] },
};

/** « Vous » pour ce qui vous concerne ; l'auteur ou l'utilisateur concerné sinon. */
export const YOU = "Vous";

export interface NotificationLine {
  module: string;
  art: NavArt | undefined;
  who: string;
  what: string;
  /** « 14:05 » aujourd'hui ; « 12/11 14:05 » un autre jour. */
  when: string;
}

/** Le jour et le mois seuls : « 12/11 ». */
function dayAndMonth(value: Date, timeZone: string): string {
  const [, month, day] = isoDayIn(value, timeZone).split("-");
  return `${day ?? ""}/${month ?? ""}`;
}

/**
 * Le minimum utile d'une notification, dans l'ordre où on le lit (EXT-101) : le module, qui, ce qui
 * s'est passé (l'objet et le chiffre clé), puis l'heure. « Trader · Vous · Achat de 10 KO exécuté à
 * 61,20 USD · 14:05 ».
 */
export function lineOf(
  notification: NotificationResponse,
  now: Date,
  timeZone: string,
): NotificationLine {
  const { label, art } = MODULES[notification.type];
  const created = new Date(notification.createdAt);
  const isToday = isoDayIn(created, timeZone) === isoDayIn(now, timeZone);
  const clock = formatClock(created, timeZone);
  return {
    module: label,
    art,
    who: notification.subjectName ?? YOU,
    what: notification.summary,
    when: isToday ? clock : `${dayAndMonth(created, timeZone)} ${clock}`,
  };
}

/** Le texte lu d'une ligne, sans l'image : « Trader · Vous · … · 14:05 ». */
export function lineText(line: NotificationLine): string {
  return [line.module, line.who, line.what, line.when].join(" · ");
}
