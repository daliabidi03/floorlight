import { describe, expect, it } from "vitest";

import type { DayActivityResponse } from "@/shared/lib/api/generated/core-api";

import {
  activeClientsTakeaway,
  bucketLabel,
  dayAxisLabel,
  distributionTakeaway,
  ordersTakeaway,
} from "./statistics-text";

function day(date: string, placed: number, filled: number, active: number): DayActivityResponse {
  return {
    day: date,
    activeClients: active,
    ordersPlaced: placed,
    ordersFilled: filled,
    ordersPartiallyFilled: 0,
    ordersPending: 0,
    ordersCancelled: 0,
    ordersRejected: 0,
    ordersExpired: placed - filled,
  };
}

/** Le français sépare « 78 % » d'une espace fine insécable : comparée ici comme une espace. */
function normalizeSpaces(text: string): string {
  return text.replace(/[\u202f\u00a0]/g, " ");
}

const DAYS = [
  day("2026-10-28", 40, 30, 20),
  day("2026-10-29", 60, 48, 30),
  day("2026-10-30", 0, 0, 0),
];

describe("textes des statistiques (ADM-11)", () => {
  it("dit combien d'ordres, quelle part exécutée et le jour le plus chargé", () => {
    expect(normalizeSpaces(ordersTakeaway(DAYS) ?? "")).toBe(
      "100 ordres passés sur la période, dont 78 % exécutés ; le jour le plus chargé : jeudi 29/10/2026, avec 60 ordres.",
    );
    // Rien à retenir d'une période vide : la carte le dit une fois, par sa ligne vide (EXT-242)
    expect(ordersTakeaway([day("2026-10-30", 0, 0, 0)])).toBeUndefined();
  });

  it("fait la moyenne des seuls jours où des clients sont venus", () => {
    expect(activeClientsTakeaway(DAYS)).toBe(
      "En moyenne 25 clients actifs les jours d'activité ; au plus 30, le jeudi 29/10/2026.",
    );
    expect(activeClientsTakeaway([day("2026-10-30", 0, 0, 0)])).toBeUndefined();
  });

  it("nomme chaque tranche de rendement avec son signe", () => {
    expect(normalizeSpaces(bucketLabel({ from: null, to: "-0.20", clients: 1 }))).toBe(
      "moins de -20 %",
    );
    expect(normalizeSpaces(bucketLabel({ from: "-0.05", to: "0", clients: 1 }))).toBe(
      "de -5 % à 0 %",
    );
    expect(normalizeSpaces(bucketLabel({ from: "0.05", to: "0.10", clients: 1 }))).toBe(
      "de +5 % à +10 %",
    );
    expect(normalizeSpaces(bucketLabel({ from: "0.20", to: null, clients: 1 }))).toBe(
      "+20 % et plus",
    );
  });

  it("compte les clients sous zéro et ceux à zéro ou plus", () => {
    expect(
      normalizeSpaces(
        distributionTakeaway([
          { from: null, to: "-0.20", clients: 2 },
          { from: "-0.05", to: "0", clients: 3 },
          { from: "0", to: "0.05", clients: 5 },
        ]),
      ),
    ).toBe("Sur 10 clients qui ont un portefeuille, 5 sont à 0 % ou plus, 5 en dessous.");
  });

  it("écrit le jour de l'axe en jour et mois", () => {
    expect(dayAxisLabel("2026-10-29")).toBe("29/10");
  });
});
