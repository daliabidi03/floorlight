import type { RadarEventResponse } from "@/shared/lib/api/generated/core-api";
import {
  countOf,
  formatDate,
  formatDayWithWeekday,
  formatMoney,
  formatPercent,
  formatPlainNumber,
  formatRate,
  formatRelativeTime,
  formatTime,
  isCurrencyCode,
} from "@/shared/i18n/format";

/**
 * Un événement du Radar dit en clair (EXT-243, B.4) : ce qui s'est passé, pourquoi c'est
 * important, l'actif ou le marché concerné, et où le voir. Construit par règles à partir des
 * données ; jamais une recommandation d'achat ou de vente. Repris par le centre des notifications.
 */

export type RadarIcon = "rise" | "fall" | "anomaly" | "risk" | "news" | "agenda";

export interface RadarLine {
  what: string;
  why: string;
  subject: string;
  icon: RadarIcon;
  to: string;
}

const ZONE_LABELS: Record<string, string> = {
  US: "États-Unis",
  EA: "Zone euro",
  GB: "Royaume-Uni",
  JP: "Japon",
  CH: "Suisse",
  TN: "Tunisie",
};

const TONE_LABELS: Record<string, string> = {
  positive: "Ton positif",
  neutral: "Ton neutre",
  negative: "Ton négatif",
};

const TRIGGER_NAMES: Record<string, string> = {
  LIMIT: "ordre à cours limité",
  STOP_LOSS: "stop-loss",
  TAKE_PROFIT: "prise de bénéfice",
};

/** Le dernier recours : un événement d'un type que l'écran ne connaît pas encore. */
const FALLBACK: RadarLine = {
  what: "Événement de marché",
  why: "",
  subject: "",
  icon: "news",
  to: "/markets",
};

function money(value: string | null, currency: string | null): string {
  if (value === null) {
    return "";
  }
  return isCurrencyCode(currency) ? formatMoney(value, currency) : formatPlainNumber(value, 2);
}

export function radarLineOf(event: RadarEventResponse, now: Date = new Date()): RadarLine {
  const symbolPage = `/markets/${encodeURIComponent(event.subject)}`;
  if (event.move !== null) {
    const isRise = event.move.changeRatio > 0;
    return {
      what: `${event.move.name} ${formatPercent(event.move.changeRatio, 2)}, plus forte ${isRise ? "hausse" : "baisse"} du jour`,
      why:
        event.move.relativeVolume === null
          ? `Séance du ${formatDate(event.move.day)} ; volume non publié`
          : `Volume ${formatPlainNumber(event.move.relativeVolume, 1)} fois sa moyenne des 60 séances`,
      subject: event.subject,
      icon: isRise ? "rise" : "fall",
      to: symbolPage,
    };
  }
  if (event.anomaly !== null) {
    return {
      what: `Séance inhabituelle sur ${event.subject}, le ${formatDate(event.anomaly.day)}`,
      why:
        event.anomaly.sentence ??
        (event.anomaly.zScore === null
          ? "Repérée par le modèle d'anomalies"
          : `Z-score de ${formatPlainNumber(event.anomaly.zScore, 1)}`),
      subject: event.subject,
      icon: "anomaly",
      to: symbolPage,
    };
  }
  if (event.risk !== null) {
    const risk = event.risk;
    if (risk.trigger === "RISK_ALERTS") {
      const count = risk.alertCount ?? 0;
      return {
        what: countOf(count, "alerte de risque ouverte", "alertes de risque ouvertes"),
        why: "Une limite de votre politique de risque est dépassée ou approchée",
        subject: "Portefeuille",
        icon: "risk",
        to: "/portfolios",
      };
    }
    const name = TRIGGER_NAMES[risk.trigger] ?? "ordre";
    const distance =
      risk.distanceRatio === null ? "" : ` à ${formatRate(risk.distanceRatio, 1)} de son seuil`;
    const threshold = money(risk.triggerPrice, risk.currency);
    const why =
      risk.trigger === "LIMIT"
        ? `${risk.side === "SELL" ? "Vente" : "Achat"}${risk.quantity === null ? "" : ` de ${formatPlainNumber(risk.quantity)}`} à ${threshold}`
        : risk.trigger === "STOP_LOSS"
          ? `Il vendra sous ${threshold}`
          : `Elle vendra au-dessus de ${threshold}`;
    return {
      what: `Votre ${name} ${event.subject}${distance}`,
      why: `${why} ; dernier cours ${money(risk.lastPrice, risk.currency)}`,
      subject: "Portefeuille",
      icon: "risk",
      to: "/portfolios",
    };
  }
  if (event.news !== null) {
    return {
      what: event.news.title,
      why: `${TONE_LABELS[event.news.tone] ?? "Ton inconnu"} · ${event.news.publisher}, ${formatRelativeTime(event.news.publishedAt, now)}`,
      subject: event.subject,
      icon: "news",
      to: symbolPage,
    };
  }
  if (event.agenda !== null) {
    const agenda = event.agenda;
    const at = agenda.startsAt === null ? "" : ` à ${formatTime(new Date(agenda.startsAt))}`;
    return {
      what: agenda.title,
      why: `${formatDayWithWeekday(agenda.day)}${at}`,
      subject: ZONE_LABELS[agenda.zone] ?? agenda.zone,
      icon: "agenda",
      to: "/markets",
    };
  }
  return FALLBACK;
}
