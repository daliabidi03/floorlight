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
  it("dit « délai Yahoo : aucun », jamais « temps réel », quand la place n'est pas différée (AUD-24)", () => {
    const apple = { symbol: "AAPL", quoteProvider: "YAHOO_FINANCE" as const, quoteDelayMinutes: 0 };

    expect(quoteFreshness(apple, REAL, YAHOO_OK, TUNIS)).toEqual({
      short: "délai Yahoo : aucun",
      long: "Sans délai chez Yahoo Finance, relevé par Floorlight par intervalles : cours du 27/10/2026 14:45:00.",
    });
  });

  it("donne le délai publié par la place et l'heure du cours", () => {
    const airbus = {
      symbol: "AIR",
      quoteProvider: "YAHOO_FINANCE" as const,
      quoteDelayMinutes: 15,
    };

    expect(quoteFreshness(airbus, REAL, YAHOO_OK, TUNIS)).toEqual({
      short: "délai Yahoo : 15 min",
      long: "Différé de 15 min par Yahoo Finance : cours du 27/10/2026 14:45:00.",
    });
  });

  it("n'invente pas de délai quand le fournisseur ne le publie pas", () => {
    const cocaCola = {
      symbol: "KO",
      quoteProvider: "YAHOO_FINANCE" as const,
      quoteDelayMinutes: null,
    };

    expect(quoteFreshness(cocaCola, REAL, YAHOO_OK, TUNIS)).toEqual({
      short: "délai Yahoo : non publié",
      long: "Yahoo Finance ne publie pas le délai de cette place : cours du 27/10/2026 14:45:00.",
    });
  });

  it("date un cours de la BCT de sa journée, à Tunis", () => {
    const dinar = { symbol: "USDTND", quoteProvider: "BCT" as const, quoteDelayMinutes: null };
    // 25/10/2026 23:00 UTC = 26/10/2026 00:00 à Tunis
    const official = { source: "REAL_DELAYED" as const, quotedAt: "2026-10-25T23:00:00Z" };

    expect(quoteFreshness(dinar, official, null, "America/New_York").short).toBe(
      "cours BCT du 26/10/2026",
    );
  });

  it("dit qu'un prix d'obligation est calculé sur la courbe officielle d'un jour, sans fuseau", () => {
    const bund = {
      symbol: "BUND-2035",
      quoteProvider: "OFFICIAL_CURVE" as const,
      quoteDelayMinutes: null,
    };
    // Courbe du 28/10, datée à minuit UTC : la même journée vue de New York comme de Tunis
    const computed = { source: "COMPUTED_FROM_CURVE" as const, quotedAt: "2026-10-28T00:00:00Z" };

    const freshness = quoteFreshness(bund, computed, null, "America/New_York");

    expect(freshness.short).toBe("courbe du 28/10/2026");
    expect(freshness.long).toMatch(
      /^Prix calculé sur la courbe de taux officielle du 28\/10\/2026/,
    );
    expect(freshness.long).toContain("ce n'est pas une cotation de marché");
  });

  it("dit pourquoi un prix est simulé : la raison exacte de l'instrument, l'attente, ou le mode choisi", () => {
    const bond = {
      symbol: "TN-2033",
      quoteProvider: null,
      quoteDelayMinutes: null,
      simulatedReason: "Aucune cotation gratuite des BTA en séance.",
    };
    const airbus = {
      symbol: "AIR",
      quoteProvider: "YAHOO_FINANCE" as const,
      quoteDelayMinutes: 15,
    };

    // EXT-58 : la raison donnée par market-engine pour cet instrument
    expect(quoteFreshness(bond, SIMULATED, YAHOO_OK, TUNIS).long).toBe(
      "Prix simulé. Aucune cotation gratuite des BTA en séance.",
    );
    // Aucun vrai cours encore connu : jamais présenté comme un repli qui « repart du réel »
    expect(quoteFreshness(airbus, SIMULATED, YAHOO_DOWN, TUNIS)).toEqual({
      short: "",
      long: "Prix simulé : Yahoo Finance ne répond plus, et aucun vrai cours n'est encore connu pour cet instrument. Il sera remplacé dès la première réponse.",
    });
    expect(quoteFreshness(airbus, SIMULATED, YAHOO_OK, TUNIS).long).toBe(
      "Prix simulé en attendant le premier vrai cours de la source : Yahoo Finance.",
    );
    // EXT-59 : symbole que le fournisseur dit ne pas connaître
    const unknown: RealDelayedResponse = {
      providers: YAHOO_OK.providers.map((provider) => ({ ...provider, notFound: ["AIR"] })),
    };
    expect(quoteFreshness(airbus, SIMULATED, unknown, TUNIS)).toEqual({
      short: "symbole inconnu",
      long: "Prix simulé : Yahoo Finance ne connaît pas ce symbole, aucun vrai cours n'est disponible.",
    });
    expect(quoteFreshness(airbus, SIMULATED, null, TUNIS).long).toBe(
      "Prix simulé : la plateforme est en mode Simulé.",
    );
  });
});

describe("fil interrompu (EXT-56)", () => {
  it("garde le dernier vrai cours, dit depuis quand le fournisseur se tait, jamais « simulé »", () => {
    const coca = { symbol: "KO", quoteProvider: "YAHOO_FINANCE" as const, quoteDelayMinutes: null };
    const interrupted = { ...REAL, feedInterruptedSince: "2026-10-27T14:00:12Z" };

    const freshness = quoteFreshness(coca, interrupted, YAHOO_DOWN, TUNIS);

    expect(freshness.short).toBe("fil interrompu");
    expect(freshness.long.replace(/\s/gu, " ")).toBe(
      "Fil interrompu depuis le 27/10/2026 15:00:12 : Yahoo Finance ne répond plus. Voici son dernier vrai cours, du 27/10/2026 14:45:00. Aucun prix simulé ne le remplace.",
    );
  });

  it("un cours dont le fil répond reste un cours différé ordinaire", () => {
    const coca = { symbol: "KO", quoteProvider: "YAHOO_FINANCE" as const, quoteDelayMinutes: 15 };
    expect(
      quoteFreshness(coca, { ...REAL, feedInterruptedSince: null }, YAHOO_OK, TUNIS).short,
    ).toBe("délai Yahoo : 15 min");
  });
});
