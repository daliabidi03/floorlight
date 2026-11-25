import type {
  EconomicEventResponse,
  EventCategory,
  Zone,
} from "@/shared/lib/api/generated/market-engine";

const MS_PER_SECOND = 1_000;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3_600;
const SECONDS_PER_DAY = 86_400;
const MS_PER_DAY = SECONDS_PER_DAY * MS_PER_SECOND;

/** Ce qu'annonce chaque événement, en français : le titre publié par la source suit. */
const EVENT_LABELS: Record<EventCategory, Partial<Record<Zone, string>>> = {
  CENTRAL_BANK: {
    US: "Décision de taux de la Fed (FOMC)",
    EA: "Décision de taux de la BCE",
    CH: "Décision de taux de la BNS",
  },
  GDP: {
    US: "PIB des États-Unis",
    EA: "PIB de la zone euro",
    TN: "Croissance du PIB de la Tunisie",
  },
  INFLATION: {
    US: "Inflation PCE des États-Unis (revenus et dépenses des ménages)",
    EA: "Inflation de la zone euro",
    TN: "Inflation en Tunisie",
  },
  EMPLOYMENT: {
    EA: "Chômage de la zone euro",
    TN: "Chômage en Tunisie",
  },
};

const CATEGORY_LABELS: Record<EventCategory, string> = {
  CENTRAL_BANK: "Banque centrale",
  GDP: "PIB",
  INFLATION: "Inflation",
  EMPLOYMENT: "Emploi",
};

export function eventLabel(event: EconomicEventResponse): string {
  return EVENT_LABELS[event.category][event.zone] ?? CATEGORY_LABELS[event.category];
}

export function categoryLabel(category: EventCategory): string {
  return CATEGORY_LABELS[category];
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Compte à rebours jusqu'à une heure publiée : « dans 2 j 03 h 12 min 05 s », « dans 4 min 05 s » ;
 * une fois l'heure passée, « publié il y a 3 h » (ou « il y a 12 min »).
 */
export function formatCountdown(target: Date, now: Date): string {
  const seconds = Math.floor((target.getTime() - now.getTime()) / MS_PER_SECOND);
  if (seconds <= 0) {
    const elapsed = -seconds;
    if (elapsed < SECONDS_PER_HOUR) {
      return `publié il y a ${String(Math.floor(elapsed / SECONDS_PER_MINUTE))} min`;
    }
    return `publié il y a ${String(Math.floor(elapsed / SECONDS_PER_HOUR))} h`;
  }
  const days = Math.floor(seconds / SECONDS_PER_DAY);
  const hours = Math.floor((seconds % SECONDS_PER_DAY) / SECONDS_PER_HOUR);
  const minutes = Math.floor((seconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const rest = seconds % SECONDS_PER_MINUTE;
  if (days > 0) {
    return `dans ${String(days)} j ${twoDigits(hours)} h ${twoDigits(minutes)} min ${twoDigits(rest)} s`;
  }
  if (hours > 0) {
    return `dans ${String(hours)} h ${twoDigits(minutes)} min ${twoDigits(rest)} s`;
  }
  return `dans ${String(minutes)} min ${twoDigits(rest)} s`;
}

/** Jour du calendrier « 2026-11-04 » dans le fuseau donné : le numéro de jour depuis 1970. */
function dayNumber(day: string): number {
  return Math.floor(Date.parse(`${day}T00:00:00Z`) / MS_PER_DAY);
}

function todayIn(now: Date, timezone: string): string {
  // « en-CA » écrit les dates AAAA-MM-JJ
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(now);
}

/**
 * Événement dont la source ne publie que le jour : « aujourd'hui », « demain », « dans 6 jours »,
 * « hier ». Aucune heure n'est inventée.
 */
export function formatDayCountdown(day: string, now: Date, timezone: string): string {
  const difference = dayNumber(day) - dayNumber(todayIn(now, timezone));
  if (difference === 0) {
    return "aujourd'hui";
  }
  if (difference === 1) {
    return "demain";
  }
  if (difference === -1) {
    return "hier";
  }
  return difference > 0
    ? `dans ${String(difference)} jours`
    : `il y a ${String(-difference)} jours`;
}

/**
 * La prochaine publication dont la source annonce l'heure (mise en avant avec son compte à
 * rebours) ; undefined si aucune. L'agenda compact ne la répète pas dans sa liste (EXT-231).
 */
export function nextTimedPublicationOf(
  events: readonly EconomicEventResponse[],
  now: Date,
): EconomicEventResponse | undefined {
  return events.find(
    (event) => event.startsAt !== null && Date.parse(event.startsAt) > now.getTime(),
  );
}

/**
 * Ce qui reste à publier : une publication datée à l'heure et déjà passée sort de « À venir » (le
 * calendrier du jour garde les publications du matin ; EXT-241, V-44). Sans heure, une publication
 * du jour reste : rien ne dit qu'elle est sortie.
 */
export function upcomingEvents(
  events: EconomicEventResponse[],
  now: Date,
): EconomicEventResponse[] {
  return events.filter(
    (event) => event.startsAt === null || Date.parse(event.startsAt) > now.getTime(),
  );
}
