import { describe, expect, it, vi } from "vitest";

import {
  formatClock,
  formatDate,
  formatDateTime,
  formatDateTimeSeconds,
  formatDayIn,
  formatDayWithWeekday,
  formatDuration,
  formatMoney,
  formatNumber,
  formatPercent,
  formatPlainNumber,
  formatPoints,
  formatRate,
  formatRelativeTime,
  formatTimeZoneName,
  formatZone,
} from "./format";

// Intl insère des espaces insécables (U+00A0 et U+202F) : on les normalise pour comparer.
function normalizeSpaces(text: string): string {
  return text.replace(/[\u00a0\u202f]/g, " ");
}

describe("formatage fr-FR", () => {
  it("sépare les milliers par une espace et utilise la virgule décimale", () => {
    expect(normalizeSpaces(formatNumber(1234.5))).toBe("1 234,50");
  });

  it("écrit toujours la devise en code ISO", () => {
    expect(normalizeSpaces(formatMoney("1234.56", "USD"))).toBe("1 234,56 USD");
    expect(normalizeSpaces(formatMoney(-50, "TND"))).toBe("-50,00 TND");
  });

  it("accepte les montants décimaux exacts reçus en chaîne", () => {
    expect(normalizeSpaces(formatMoney("1000000.1", "EUR"))).toBe("1 000 000,10 EUR");
  });

  it("n'écrit jamais un zéro négatif après l'arrondi", () => {
    expect(normalizeSpaces(formatNumber(-0.001))).toBe("0,00");
    expect(normalizeSpaces(formatMoney(-0.001, "USD"))).toBe("0,00 USD");
    expect(normalizeSpaces(formatRate(-0.00001, 1))).toBe("0,0 %");
    expect(normalizeSpaces(formatPlainNumber(-0.00001))).toBe("0");
    expect(normalizeSpaces(formatNumber(-0.02))).toBe("-0,02");
  });

  it("écrit un score en points de pourcentage, signé (F-ARN-01)", () => {
    expect(normalizeSpaces(formatPoints(0.05))).toBe("+5,00 pts");
    expect(normalizeSpaces(formatPoints(-0.1234))).toBe("-12,34 pts");
    expect(normalizeSpaces(formatPoints(-0.00001))).toBe("0,00 pts");
  });

  it("affiche le signe des pourcentages", () => {
    expect(normalizeSpaces(formatPercent(0.024))).toBe("+2,4 %");
    expect(normalizeSpaces(formatPercent(-0.031))).toBe("-3,1 %");
    expect(normalizeSpaces(formatPercent(0))).toBe("0,0 %");
  });

  it("formate les dates en jour/mois/année heure:minute dans le fuseau demandé", () => {
    const utcInstant = "2026-10-26T13:05:00Z";

    expect(formatDateTime(utcInstant, "Africa/Tunis")).toBe("26/10/2026 14:05");
    expect(formatDateTime(utcInstant, "UTC")).toBe("26/10/2026 13:05");
  });

  it("formate une date seule sans la décaler d'un jour, quel que soit le fuseau", () => {
    expect(formatDate("2035-11-15")).toBe("15/11/2035");
  });

  it("formate un taux sans signe, avec deux décimales", () => {
    expect(normalizeSpaces(formatRate("0.0425"))).toBe("4,25 %");
    expect(normalizeSpaces(formatRate(0.03))).toBe("3,00 %");
  });
});

describe("formatDateTimeSeconds", () => {
  it("donne la date et l'heure à la seconde dans le fuseau choisi", () => {
    // 14:35:09 UTC = 15:35:09 à Tunis (UTC+1)
    expect(formatDateTimeSeconds(new Date("2020-03-02T14:35:09Z"), "Africa/Tunis")).toBe(
      "02/03/2020 15:35:09",
    );
  });
});

describe("heures et jours des calendriers de place", () => {
  it("donne l'heure sans secondes dans le fuseau demandé", () => {
    // 18:00 UTC = 13:00 à New York (UTC-5 en novembre) = 19:00 à Paris (UTC+1)
    expect(formatClock("2026-11-27T18:00:00Z", "America/New_York")).toBe("13:00");
    expect(formatClock("2026-11-27T18:00:00Z", "Europe/Paris")).toBe("19:00");
  });

  it("donne le jour d'un instant dans le fuseau demandé", () => {
    // 25/10/2026 23:00 UTC = 26/10/2026 00:00 à Tunis (UTC+1)
    expect(formatDayIn("2026-10-25T23:00:00Z", "Africa/Tunis")).toBe("26/10/2026");
    expect(formatDayIn("2026-10-25T23:00:00Z", "America/New_York")).toBe("25/10/2026");
  });

  it("nomme le jour de la semaine d'une date sans heure, le même partout", () => {
    expect(formatDayWithWeekday("2026-11-26")).toBe("jeudi 26/11/2026");
  });
});

describe("formatRelativeTime", () => {
  const now = new Date("2026-10-30T14:00:00Z");

  it("dit depuis combien de temps, en minutes, heures ou jours", () => {
    expect(formatRelativeTime("2026-10-30T13:47:00Z", now)).toBe("il y a 13 minutes");
    expect(formatRelativeTime("2026-10-30T11:30:00Z", now)).toBe("il y a 2 heures");
    expect(formatRelativeTime("2026-10-29T13:00:00Z", now)).toBe("hier");
    expect(formatRelativeTime("2026-10-30T13:59:50Z", now)).toBe("à l'instant");
  });

  it("au-delà d'une semaine, donne la date", () => {
    expect(formatRelativeTime("2026-10-01T10:00:00Z", now)).toBe("01/10/2026");
  });
});

describe("formatDuration", () => {
  it("arrondit à la minute et passe aux heures au-delà de 60 minutes", () => {
    expect(formatDuration(0)).toBe("0 min");
    expect(formatDuration(45)).toBe("< 1 min");
    expect(formatDuration(720)).toBe("12 min");
    expect(formatDuration(3_900)).toBe("1 h 05 min");
    expect(formatDuration(90_000)).toBe("25 h 00 min");
  });
});

describe("fuseau d'une heure affichée (EXT-196)", () => {
  it("donne le fuseau en abrégé, dans celui demandé", () => {
    const noon = new Date("2026-11-20T11:00:00Z");

    expect(formatZone(noon, "Africa/Tunis")).toBe("UTC+1");
    expect(formatZone(noon, "UTC")).toBe("UTC");
  });

  it("dit un fuseau en clair, jamais son identifiant technique (EXT-241, V-03)", () => {
    const winter = new Date("2026-01-15T12:00:00Z");
    expect(formatTimeZoneName("America/Argentina/Buenos_Aires", winter)).toBe(
      "UTC−3, heure normale d’Argentine",
    );
    expect(formatTimeZoneName("Asia/Almaty", winter)).toBe("UTC+5, heure du Kazakhstan");
    expect(formatTimeZoneName("Europe/London", winter)).toBe("UTC, heure : Royaume-Uni");
    expect(formatTimeZoneName("UTC", winter)).toBe("UTC");
  });
});

describe("Formateurs resservis (EXT-243, Lighthouse du 01/12/2026)", () => {
  it("écrire cent nombres, pourcentages et fuseaux ne construit aucun nouveau formateur", () => {
    // Le premier écran du tableau de bord construisait un formateur par nombre écrit : le fil
    // principal restait bloqué, et Lighthouse passait de 90 à 82
    const at = new Date("2026-11-30T12:00:00Z");
    formatNumber(1);
    formatPercent(0.01, 2);
    formatTimeZoneName("Europe/Paris", at);
    const numberFormats = vi.spyOn(Intl, "NumberFormat");
    const dateTimeFormats = vi.spyOn(Intl, "DateTimeFormat");

    for (let index = 0; index < 100; index += 1) {
      formatNumber(index);
      formatPercent(index / 1000, 2);
      formatTimeZoneName("Europe/Paris", at);
    }

    expect(numberFormats).not.toHaveBeenCalled();
    expect(dateTimeFormats).not.toHaveBeenCalled();
    expect(normalizeSpaces(formatNumber(1234.5))).toBe("1 234,50");
    numberFormats.mockRestore();
    dateTimeFormats.mockRestore();
  });
});
