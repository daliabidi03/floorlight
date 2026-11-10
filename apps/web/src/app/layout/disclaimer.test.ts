import { describe, expect, it } from "vitest";

import { fakeMarketStatus } from "@/test/fake-market";

import { disclaimerText, shortDisclaimerText } from "./disclaimer";

const TAIL = " · argent virtuel · aucun conseil en investissement";

describe("bandeau d'avertissement (NFR-10)", () => {
  it("dit la vérité du mode Réel différé", () => {
    expect(disclaimerText(fakeMarketStatus({ mode: "REAL_DELAYED", source: "REAL_DELAYED" }))).toBe(
      "Prix réels de sources publiques, en direct ou différés selon la source ; instruments sans source réelle simulés et signalés" +
        TAIL,
    );
  });

  it("ne présente jamais un prix simulé ou rejoué comme réel", () => {
    expect(disclaimerText(fakeMarketStatus({ mode: "SIMULATED" }))).toBe(
      `Prix simulés par le moteur de marché${TAIL}`,
    );
    expect(
      disclaimerText(fakeMarketStatus({ mode: "HISTORICAL_REPLAY", source: "HISTORICAL_REPLAY" })),
    ).toBe(`Prix historiques rejoués${TAIL}`);
    expect(disclaimerText(fakeMarketStatus({ isFeedRunning: false }))).toBe(
      `Prix figés : le moteur de marché ne publie plus, derniers prix connus affichés${TAIL}`,
    );
  });

  it("dit le fil interrompu quand aucune source réelle ne répond, jamais « simulés » (EXT-56)", () => {
    const fallingBack = fakeMarketStatus({
      mode: "REAL_DELAYED",
      source: "REAL_DELAYED",
      realDelayed: {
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
      },
    });

    expect(disclaimerText(fallingBack)).toBe(
      `Fil interrompu : les sources réelles ne répondent pas, derniers vrais prix affichés avec leur heure, aucun prix simulé à leur place${TAIL}`,
    );
    expect(shortDisclaimerText(fallingBack)).toBe(
      "Derniers vrais prix · argent virtuel · aucun conseil",
    );
  });

  it("reste neutre tant que le mode n'est pas connu", () => {
    expect(disclaimerText(null)).toBe(
      `Prix réels de sources publiques ou simulés, toujours signalés${TAIL}`,
    );
  });
});
