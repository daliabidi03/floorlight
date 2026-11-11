import { describe, expect, it } from "vitest";

import type { ProviderStatusResponse } from "@/shared/lib/api/generated/market-engine";
import { fakeMarketStatus } from "@/test/fake-market";

import { lastUpdateOf } from "./real-delayed";

function provider(
  name: string,
  lastSuccessAt: string | null,
  code: ProviderStatusResponse["provider"] = "YAHOO_FINANCE",
): ProviderStatusResponse {
  return {
    provider: code,
    name,
    lastSuccessAt,
    fallbackReason: null,
    fallbackSince: null,
    retryAt: null,
  };
}

describe("dernière mise à jour des cours (EXT-68)", () => {
  it("en réel différé : le relevé réussi le plus récent, tous fournisseurs confondus", () => {
    const status = fakeMarketStatus({
      mode: "REAL_DELAYED",
      source: "REAL_DELAYED",
      realDelayed: {
        providers: [
          provider("Yahoo Finance", "2026-11-10T14:02:00Z"),
          provider("Banque centrale de Tunisie", "2026-11-10T14:05:30Z", "BCT"),
          provider("Sans relevé", null),
        ],
      },
    });

    expect(lastUpdateOf(status)).toEqual({
      at: "2026-11-10T14:05:30Z",
      label: "Dernière mise à jour des cours différés",
    });
  });

  it("en réel différé sans aucun relevé réussi : rien, jamais une heure inventée", () => {
    const status = fakeMarketStatus({
      mode: "REAL_DELAYED",
      source: "REAL_DELAYED",
      realDelayed: { providers: [provider("Yahoo Finance", null)] },
    });

    expect(lastUpdateOf(status)).toBeNull();
  });

  it("en mode simulé : le dernier battement du moteur, dit « simulé »", () => {
    expect(lastUpdateOf(fakeMarketStatus())).toEqual({
      at: "2026-10-27T14:00:00Z",
      label: "Dernier calcul des cours simulés",
    });
    expect(lastUpdateOf(fakeMarketStatus({ heartbeatAt: null }))).toBeNull();
    expect(lastUpdateOf(null)).toBeNull();
  });
});
