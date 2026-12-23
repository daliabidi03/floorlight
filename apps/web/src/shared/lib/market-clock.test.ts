import { describe, expect, it, vi } from "vitest";

import type { MarketResponse } from "@/shared/lib/api/generated/market-engine";

import { minuteOfDay, regionOf, regionTimelines, zonedInstant } from "./market-clock";

const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI"];

function market(
  code: string,
  timezone: string,
  city: string,
  opens: string,
  closes: string,
  overrides: Partial<MarketResponse> = {},
): MarketResponse {
  return {
    code,
    name: code,
    timezone,
    sessionState: "CLOSED",
    nextChangeAt: "2026-11-30T14:30:00Z",
    nextSessionState: "OPEN",
    sessions: WEEKDAYS.map((day) => ({
      opens: `${day} ${opens}`,
      closes: `${day} ${closes}`,
      preOpenMinutes: 0,
    })),
    upcomingCalendarDays: [],
    calendarSource: "exchange_calendars",
    calendarUntil: "2027-12-31",
    scheduleNote: null,
    city,
    latitude: null,
    longitude: null,
    referenceSymbol: null,
    ...overrides,
  };
}

const NYSE = market("NYSE", "America/New_York", "New York", "09:30", "16:00");
const EURONEXT = market("XPAR", "Europe/Paris", "Paris", "09:00", "17:30", {
  sessionState: "OPEN",
});

describe("Horloge des places (EXT-243, B.2)", () => {
  it("place une heure murale dans son fuseau, heure d'hiver et heure d'été", () => {
    expect(zonedInstant("2026-11-30", "09:30", "America/New_York").toISOString()).toBe(
      "2026-11-30T14:30:00.000Z",
    );
    expect(zonedInstant("2026-07-01", "09:30", "America/New_York").toISOString()).toBe(
      "2026-07-01T13:30:00.000Z",
    );
    expect(zonedInstant("2026-11-30", "09:00", "Europe/Paris").toISOString()).toBe(
      "2026-11-30T08:00:00.000Z",
    );
  });

  it("range chaque place dans sa région par son fuseau", () => {
    expect(regionOf("Asia/Tokyo")).toBe("ASIA_PACIFIC");
    expect(regionOf("Australia/Sydney")).toBe("ASIA_PACIFIC");
    expect(regionOf("Asia/Riyadh")).toBe("AFRICA_MIDDLE_EAST");
    expect(regionOf("Africa/Tunis")).toBe("AFRICA_MIDDLE_EAST");
    expect(regionOf("Europe/London")).toBe("EUROPE");
    expect(regionOf("America/Sao_Paulo")).toBe("AMERICAS");
    expect(regionOf("UTC")).toBeNull();
  });

  it("montre, à l'heure de Paris, Paris ouverte et New York à venir", () => {
    // Lundi 30/11/2026, 15 h 00 à Paris
    const now = new Date("2026-11-30T14:00:00Z");

    const [, europe, africa, americas] = regionTimelines([NYSE, EURONEXT], now, "Europe/Paris");

    // 09:00-17:30 à Paris : minutes 540 à 1 050
    expect(europe?.segments).toEqual([
      { startMinute: 540, endMinute: 1050, state: "open", places: ["Paris"] },
    ]);
    expect(europe?.places).toEqual(["Paris"]);
    expect(europe?.openPlaces).toBe(1);
    // 09:30-16:00 à New York : 15:30-22:00 à Paris
    expect(americas?.segments).toEqual([
      { startMinute: 930, endMinute: 1320, state: "upcoming", places: ["New York"] },
    ]);
    expect(africa?.segments).toEqual([]);
    expect(minuteOfDay(now, "Europe/Paris")).toBe(900);
  });

  it("un jour férié n'a pas de séance, une fermeture anticipée raccourcit la bande", () => {
    const closedAtChristmas = market("NYSE", "America/New_York", "New York", "09:30", "16:00", {
      upcomingCalendarDays: [
        { day: "2026-12-24", isClosed: false, closesAt: "2026-12-24T18:00:00Z" },
        { day: "2026-12-25", isClosed: true, closesAt: null },
      ],
    });

    const [christmasEve] = regionTimelines(
      [closedAtChristmas],
      new Date("2026-12-24T12:00:00Z"),
      "Europe/Paris",
    ).filter((timeline) => timeline.region === "AMERICAS");
    const [christmas] = regionTimelines(
      [closedAtChristmas],
      new Date("2026-12-25T12:00:00Z"),
      "Europe/Paris",
    ).filter((timeline) => timeline.region === "AMERICAS");

    // 15:30 à Paris, clôture avancée à 13:00 à New York, soit 19:00 à Paris
    expect(christmasEve?.segments).toEqual([
      { startMinute: 930, endMinute: 1140, state: "upcoming", places: ["New York"] },
    ]);
    expect(christmas?.segments).toEqual([]);
  });

  it("le samedi, aucune région n'a de séance", () => {
    const timelines = regionTimelines(
      [NYSE, EURONEXT],
      new Date("2026-11-28T12:00:00Z"),
      "Europe/Paris",
    );

    expect(timelines.every((timeline) => timeline.segments.length === 0)).toBe(true);
  });

  it("un formateur par fuseau, pas un par séance : la frise de 40 places se calcule sans bloquer l'écran", () => {
    // Le tableau de bord du 01/12/2026 : 4 formateurs construits par séance, sur trois jours et
    // chaque place, bloquaient le fil principal 216 ms au premier affichage (Lighthouse 82 au lieu de 90)
    const zones = ["America/New_York", "Europe/Paris", "Asia/Tokyo", "Africa/Tunis"];
    const markets = Array.from({ length: 40 }, (_, index) =>
      market(
        `M${String(index)}`,
        zones[index % zones.length] ?? "UTC",
        `Place ${String(index)}`,
        "09:00",
        "17:00",
      ),
    );
    // Une première frise met en place les formateurs des quatre fuseaux et de l'utilisateur
    regionTimelines(markets, new Date("2026-11-30T14:00:00Z"), "Europe/Paris");
    const constructions = vi.spyOn(Intl, "DateTimeFormat");

    regionTimelines(markets, new Date("2026-11-30T14:01:00Z"), "Europe/Paris");
    minuteOfDay(new Date("2026-11-30T14:01:00Z"), "Europe/Paris");

    expect(constructions).not.toHaveBeenCalled();
    constructions.mockRestore();
  });
});
