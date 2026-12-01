import type { MarketResponse } from "@/shared/lib/api/generated/market-engine";

/**
 * L'Horloge des places (EXT-243, B.2, ADR-110 A1) : les séances réelles de chaque région sur les
 * 24 heures du jour de l'utilisateur, dans son fuseau. Les séances viennent du calendrier des
 * places (`exchange_calendars`, lu par market-engine), jours fériés et fermetures anticipées
 * compris. Aucune séance n'est devinée : une place sans séance ce jour-là n'a pas de bande.
 */

export type MarketRegion = "ASIA_PACIFIC" | "EUROPE" | "AFRICA_MIDDLE_EAST" | "AMERICAS";

export const REGION_LABELS: Record<MarketRegion, string> = {
  ASIA_PACIFIC: "Asie-Pacifique",
  EUROPE: "Europe",
  AFRICA_MIDDLE_EAST: "Afrique, Moyen-Orient",
  AMERICAS: "Amériques",
};

/** Dans l'ordre du soleil : la journée de bourse commence en Asie. */
export const REGIONS: MarketRegion[] = ["ASIA_PACIFIC", "EUROPE", "AFRICA_MIDDLE_EAST", "AMERICAS"];

/** Les fuseaux d'Asie qui sont au Moyen-Orient. */
const MIDDLE_EAST_ZONES = new Set([
  "Asia/Riyadh",
  "Asia/Dubai",
  "Asia/Qatar",
  "Asia/Kuwait",
  "Asia/Bahrain",
  "Asia/Muscat",
  "Asia/Jerusalem",
  "Asia/Tel_Aviv",
  "Asia/Amman",
  "Asia/Beirut",
  "Asia/Baghdad",
  "Asia/Tehran",
]);

const MINUTES_PER_DAY = 24 * 60;
const MINUTE_MS = 60_000;
const DAY_MS = MINUTES_PER_DAY * MINUTE_MS;
const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
/** Les places d'une région nommées sur sa bande. */
const NAMED_PLACES = 3;

export function regionOf(timeZone: string): MarketRegion | null {
  if (MIDDLE_EAST_ZONES.has(timeZone) || timeZone.startsWith("Africa/")) {
    return "AFRICA_MIDDLE_EAST";
  }
  if (timeZone.startsWith("Europe/")) {
    return "EUROPE";
  }
  if (timeZone.startsWith("America/")) {
    return "AMERICAS";
  }
  if (
    timeZone.startsWith("Asia/") ||
    timeZone.startsWith("Australia/") ||
    timeZone.startsWith("Pacific/")
  ) {
    return "ASIA_PACIFIC";
  }
  return null;
}

/**
 * Construire un formateur `Intl` coûte cher (le fuseau se charge à chaque fois) : la frise en
 * construisait quatre par séance, sur trois jours et chaque place, soit plus de 300 par affichage,
 * et le premier écran du tableau de bord restait bloqué plus de 200 ms. Un formateur par fuseau est
 * gardé et resservi : le résultat est le même.
 */
const DAY_FORMATS = new Map<string, Intl.DateTimeFormat>();
const WALL_CLOCK_FORMATS = new Map<string, Intl.DateTimeFormat>();

function dayFormatOf(timeZone: string): Intl.DateTimeFormat {
  let format = DAY_FORMATS.get(timeZone);
  if (format === undefined) {
    format = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    DAY_FORMATS.set(timeZone, format);
  }
  return format;
}

function wallClockFormatOf(timeZone: string): Intl.DateTimeFormat {
  let format = WALL_CLOCK_FORMATS.get(timeZone);
  if (format === undefined) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    WALL_CLOCK_FORMATS.set(timeZone, format);
  }
  return format;
}

/** Le jour (« 2026-11-30 ») d'un instant dans un fuseau. */
export function dayIn(at: Date, timeZone: string): string {
  return dayFormatOf(timeZone).format(at);
}

/** L'écart (ms) d'un fuseau à UTC, à un instant donné : +1 h à Paris l'hiver. */
function offsetMs(at: Date, timeZone: string): number {
  const parts = wallClockFormatOf(timeZone).formatToParts(at);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  const asUtc = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    value("hour"),
    value("minute"),
    value("second"),
  );
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/** L'instant d'une heure murale (« 2026-11-30 », « 09:30 ») dans un fuseau. */
export function zonedInstant(day: string, time: string, timeZone: string): Date {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const wall = Date.UTC(year, month - 1, date, hours, minutes);
  // Deux passes : l'écart au premier essai peut changer de part et d'autre d'un changement d'heure
  const first = wall - offsetMs(new Date(wall), timeZone);
  return new Date(wall - offsetMs(new Date(first), timeZone));
}

function addDays(day: string, days: number): string {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + days)).toISOString().slice(0, 10);
}

function weekdayOf(day: string): string {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(year, month - 1, date)).getUTCDay()] ?? "";
}

interface Span {
  start: number;
  end: number;
  /** Les villes des places qui ont cette séance. */
  places: string[];
}

/** Les séances d'une place qui touchent la journée [dayStart, dayEnd[ de l'utilisateur. */
export function sessionsOf(market: MarketResponse, dayStart: Date, dayEnd: Date): Span[] {
  const closedDays = new Map(
    market.upcomingCalendarDays.map((calendarDay) => [calendarDay.day, calendarDay]),
  );
  const spans: Span[] = [];
  const localToday = dayIn(dayStart, market.timezone);
  for (const offset of [-1, 0, 1]) {
    const day = addDays(localToday, offset);
    const calendarDay = closedDays.get(day);
    if (calendarDay?.isClosed === true) {
      continue;
    }
    for (const session of market.sessions) {
      const [opensDay = "", opensTime = "00:00"] = session.opens.split(" ");
      const [closesDay = "", closesTime = "00:00"] = session.closes.split(" ");
      if (opensDay !== weekdayOf(day)) {
        continue;
      }
      const length = (WEEKDAYS.indexOf(closesDay) - WEEKDAYS.indexOf(opensDay) + 7) % 7;
      const opens = zonedInstant(day, opensTime, market.timezone).getTime();
      let closes = zonedInstant(addDays(day, length), closesTime, market.timezone).getTime();
      // Une fermeture anticipée du calendrier (veille de Noël) avance la clôture
      if (calendarDay?.closesAt !== null && calendarDay?.closesAt !== undefined) {
        closes = Math.min(closes, new Date(calendarDay.closesAt).getTime());
      }
      const start = Math.max(opens, dayStart.getTime());
      const end = Math.min(closes, dayEnd.getTime());
      if (end > start) {
        spans.push({ start, end, places: [market.city ?? market.name] });
      }
    }
  }
  return spans;
}

export type SegmentState = "open" | "upcoming" | "closed";

/** Une bande de la frise : des minutes depuis minuit, dans le fuseau de l'utilisateur. */
export interface ClockSegment {
  startMinute: number;
  endMinute: number;
  state: SegmentState;
  /** Les villes des places de cette bande, sans doublon. */
  places: string[];
}

export interface RegionTimeline {
  region: MarketRegion;
  label: string;
  segments: ClockSegment[];
  /** Les villes de la région, ouvertes d'abord. */
  places: string[];
  openPlaces: number;
  totalPlaces: number;
}

function stateOf(span: Span, now: number): SegmentState {
  if (span.start <= now && now < span.end) {
    return "open";
  }
  return span.start > now ? "upcoming" : "closed";
}

/** Les séances superposées d'une région ne font qu'une bande. */
function merged(spans: Span[]): Span[] {
  const sorted = [...spans].sort((first, second) => first.start - second.start);
  const result: Span[] = [];
  for (const span of sorted) {
    const last = result.at(-1);
    if (last !== undefined && span.start <= last.end) {
      last.end = Math.max(last.end, span.end);
      last.places = [...new Set([...last.places, ...span.places])];
    } else {
      result.push({ ...span, places: [...span.places] });
    }
  }
  return result;
}

/** La journée de l'utilisateur, région par région, à l'instant `now`. */
export function regionTimelines(
  markets: MarketResponse[],
  now: Date,
  timeZone: string,
): RegionTimeline[] {
  const dayStart = zonedInstant(dayIn(now, timeZone), "00:00", timeZone);
  const dayEnd = new Date(dayStart.getTime() + DAY_MS);
  return REGIONS.map((region) => {
    const inRegion = markets.filter((market) => regionOf(market.timezone) === region);
    const spans = merged(inRegion.flatMap((market) => sessionsOf(market, dayStart, dayEnd)));
    const open = inRegion.filter((market) => market.sessionState === "OPEN");
    const cities = [...open, ...inRegion.filter((market) => market.sessionState !== "OPEN")]
      .map((market) => market.city ?? market.name)
      .filter((city, index, all) => all.indexOf(city) === index)
      .slice(0, NAMED_PLACES);
    return {
      region,
      label: REGION_LABELS[region],
      segments: spans.map((span) => ({
        startMinute: Math.round((span.start - dayStart.getTime()) / MINUTE_MS),
        endMinute: Math.round((span.end - dayStart.getTime()) / MINUTE_MS),
        state: stateOf(span, now.getTime()),
        places: span.places,
      })),
      places: cities,
      openPlaces: open.length,
      totalPlaces: inRegion.length,
    };
  });
}

/** Les minutes écoulées depuis minuit, dans le fuseau de l'utilisateur : la ligne « maintenant ». */
export function minuteOfDay(now: Date, timeZone: string): number {
  const dayStart = zonedInstant(dayIn(now, timeZone), "00:00", timeZone);
  return Math.round((now.getTime() - dayStart.getTime()) / MINUTE_MS);
}
