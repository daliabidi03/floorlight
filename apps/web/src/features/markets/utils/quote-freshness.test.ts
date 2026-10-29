import { describe, expect, it } from "vitest";

import type { RealDelayedResponse } from "@/shared/lib/api/generated/market-engine";

import { quoteFreshness } from "./quote-freshness";

const TUNIS = "Africa/Tunis";
const YAHOO_OK: RealDelayedResponse = {
  providers: [
    {
      provider: "YAHOO_FINANCE",
      name: "Yahoo Finance",
      lastSuccessAt: "2026-10-27T14:00:00Z",
      fallbackReason: null,
      fallbackSince: null,
      retryAt: null,
    },
  ],
};
const YAHOO_DOWN: RealDelayedResponse = {
  providers: [
    {
      provider: "YAHOO_FINANCE",
      name: "Yahoo Finance",
      lastSuccessAt: "2026-10-27T14:00:00Z",
      fallbackReason: "UNAVAILABLE",
      fallbackSince: "2026-10-27T14:00:12Z",
      retryAt: "2026-10-27T14:05:12Z",
    },
  ],
};
// Cours de 13:45 UTC = 14:45 à Tunis
const REAL = { source: "REAL_DELAYED" as const, quotedAt: "2026-10-27T13:45:00Z" };
const SIMULATED = { source: "SIMULATED" as const, quotedAt: "2026-10-27T14:00:00Z" };

describe("fraîcheur de chaque cotation (ADR-010)", () => {
  it("dit « temps réel » quand le fournisseur ne diffère pas la place", () => {
    const apple = { quoteProvider: "YAHOO_FINANCE" as const, quoteDelayMinutes: 0 };

    expect(quoteFreshness(apple, REAL, YAHOO_OK, TUNIS)).toEqual({
      short: "temps réel",
      long: "Temps réel chez Yahoo Finance : cours du 27/10/2026 14:45:00.",
    });
  });

  it("donne le délai publié par la place et l'heure du cours", () => {
    const airbus = { quoteProvider: "YAHOO_FINANCE" as const, quoteDelayMinutes: 15 };

    expect(quoteFreshness(airbus, REAL, YAHOO_OK, TUNIS)).toEqual({
      short: "différé 15 min",
      long: "Différé de 15 min par Yahoo Finance : cours du 27/10/2026 14:45:00.",
    });
  });

  it("n'invente pas de délai quand le fournisseur ne le publie pas", () => {
    const cocaCola = { quoteProvider: "YAHOO_FINANCE" as const, quoteDelayMinutes: null };

    expect(quoteFreshness(cocaCola, REAL, YAHOO_OK, TUNIS)).toEqual({
      short: "délai non publié",
      long: "Yahoo Finance ne publie pas le délai de cette place : cours du 27/10/2026 14:45:00.",
    });
  });

  it("date un cours de la BCT de sa journée, à Tunis", () => {
    const dinar = { quoteProvider: "BCT" as const, quoteDelayMinutes: null };
    // 25/10/2026 23:00 UTC = 26/10/2026 00:00 à Tunis
    const official = { source: "REAL_DELAYED" as const, quotedAt: "2026-10-25T23:00:00Z" };

    expect(quoteFreshness(dinar, official, null, "America/New_York").short).toBe(
      "cours BCT du 26/10/2026",
    );
  });

  it("dit qu'un prix d'obligation est calculé sur la courbe officielle d'un jour, sans fuseau", () => {
    const bund = { quoteProvider: "OFFICIAL_CURVE" as const, quoteDelayMinutes: null };
    // Courbe du 28/10, datée à minuit UTC : la même journée vue de New York comme de Tunis
    const computed = { source: "COMPUTED_FROM_CURVE" as const, quotedAt: "2026-10-28T00:00:00Z" };

    const freshness = quoteFreshness(bund, computed, null, "America/New_York");

    expect(freshness.short).toBe("courbe du 28/10/2026");
    expect(freshness.long).toMatch(
      /^Prix calculé sur la courbe de taux officielle du 28\/10\/2026/,
    );
    expect(freshness.long).toContain("ce n'est pas une cotation de marché");
  });

  it("dit pourquoi un prix est simulé : pas de source, repli, ou mode choisi", () => {
    const bond = { quoteProvider: null, quoteDelayMinutes: null };
    const airbus = { quoteProvider: "YAHOO_FINANCE" as const, quoteDelayMinutes: 15 };

    expect(quoteFreshness(bond, SIMULATED, YAHOO_OK, TUNIS).long).toBe(
      "Prix simulé : aucune source gratuite ne publie les cours de cet instrument.",
    );
    expect(quoteFreshness(airbus, SIMULATED, YAHOO_DOWN, TUNIS)).toEqual({
      short: "repli",
      long: "Prix simulé : Yahoo Finance ne répond plus, la simulation repart du dernier cours réel.",
    });
    expect(quoteFreshness(airbus, SIMULATED, YAHOO_OK, TUNIS).long).toBe(
      "Prix simulé en attendant la première cotation de la source : Yahoo Finance.",
    );
    expect(quoteFreshness(airbus, SIMULATED, null, TUNIS).long).toBe(
      "Prix simulé : la plateforme est en mode Simulé.",
    );
  });
});
