import type { SessionWindowResponse } from "@/shared/lib/api/generated/market-engine";

/** Ordre d'affichage d'une semaine de bourse : elle commence le dimanche soir (Forex, CME). */
const WEEK_ORDER = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function sortKey(weeklyTime: string): string {
  const [day = "", time = ""] = weeklyTime.split(" ");
  return `${String(WEEK_ORDER.indexOf(day))} ${time}`;
}

/** Séances triées par jour puis par heure d'ouverture : matin et après-midi côte à côte. */
export function sortedSessions(sessions: SessionWindowResponse[]): SessionWindowResponse[] {
  return [...sessions].sort((first, second) =>
    sortKey(first.opens).localeCompare(sortKey(second.opens)),
  );
}

/** Vrai quand un même jour compte deux séances (Tokyo, Hong Kong) : une pause les sépare. */
export function hasLunchBreak(sessions: SessionWindowResponse[]): boolean {
  const sameDay = sessions.filter(
    (session) => session.opens.split(" ")[0] === session.closes.split(" ")[0],
  );
  const days = sameDay.map((session) => session.opens.split(" ")[0]);
  return new Set(days).size < days.length;
}

/** Les heures d'un jour ordinaire, en heure locale : « 09:00–11:30, 12:30–15:30 » ; null si inconnues. */
export function dailyHours(sessions: SessionWindowResponse[]): string | null {
  const sorted = sortedSessions(sessions);
  const firstDay =
    sorted.find((session) => session.opens.startsWith("MON"))?.opens.split(" ")[0] ??
    sorted[0]?.opens.split(" ")[0];
  if (firstDay === undefined) {
    return null;
  }
  return sorted
    .filter((session) => session.opens.startsWith(firstDay))
    .map((session) => {
      const [, opens = ""] = session.opens.split(" ");
      const [, closes = ""] = session.closes.split(" ");
      return `${opens}–${closes}`;
    })
    .join(", ");
}
