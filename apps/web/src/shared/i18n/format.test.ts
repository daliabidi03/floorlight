import { describe, expect, it } from "vitest";

import {
  formatDate,
  formatDateTime,
  formatDateTimeSeconds,
  formatMoney,
  formatNumber,
  formatPercent,
  formatRate,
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
