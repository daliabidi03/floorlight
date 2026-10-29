import { describe, expect, it } from "vitest";

import { FAKE_ECONOMIC_CALENDAR } from "@/test/fake-market";

import { eventLabel, formatCountdown, formatDayCountdown } from "./calendar";

const NOW = new Date("2026-10-29T10:26:56Z");

function after(seconds: number): Date {
  return new Date(NOW.getTime() + seconds * 1000);
}

describe("calendrier économique : comptes à rebours", () => {
  it("compte les jours, heures, minutes et secondes jusqu'à l'heure publiée", () => {
    // 1 j + 2 h + 3 min + 4 s = 86 400 + 7 200 + 180 + 4 = 93 784 s
    expect(formatCountdown(after(93_784), NOW)).toBe("dans 1 j 02 h 03 min 04 s");
    // 3 h + 5 s = 10 805 s
    expect(formatCountdown(after(10_805), NOW)).toBe("dans 3 h 00 min 05 s");
    expect(formatCountdown(after(59), NOW)).toBe("dans 0 min 59 s");
  });

  it("dit depuis quand une publication est sortie", () => {
    expect(formatCountdown(after(-30 * 60), NOW)).toBe("publié il y a 30 min");
    expect(formatCountdown(after(-5 * 3600 - 10), NOW)).toBe("publié il y a 5 h");
  });

  it("compte en jours quand la source ne publie que le jour, dans le fuseau de l'utilisateur", () => {
    expect(formatDayCountdown("2026-10-29", NOW, "Africa/Tunis")).toBe("aujourd'hui");
    expect(formatDayCountdown("2026-10-30", NOW, "Africa/Tunis")).toBe("demain");
    expect(formatDayCountdown("2026-11-04", NOW, "Africa/Tunis")).toBe("dans 6 jours");
    expect(formatDayCountdown("2026-10-28", NOW, "Africa/Tunis")).toBe("hier");
    // 23:30 UTC le 29/10 : déjà le 30/10 à Tunis (UTC+1), encore le 29/10 à New York
    const lateEvening = new Date("2026-10-29T23:30:00Z");
    expect(formatDayCountdown("2026-10-30", lateEvening, "Africa/Tunis")).toBe("aujourd'hui");
    expect(formatDayCountdown("2026-10-30", lateEvening, "America/New_York")).toBe("demain");
  });

  it("dit en français ce qu'annonce chaque publication", () => {
    const [gdp, fomc] = FAKE_ECONOMIC_CALENDAR.events;
    expect(gdp === undefined ? "" : eventLabel(gdp)).toBe("PIB des États-Unis");
    expect(fomc === undefined ? "" : eventLabel(fomc)).toBe("Décision de taux de la Fed (FOMC)");
  });
});
