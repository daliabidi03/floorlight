import { describe, expect, it } from "vitest";

import type { AuditLogEntryResponse } from "@/shared/lib/api/generated/core-api";

import { settingChangesOf, settingLabel, settingTargetOf, settingValue } from "./settings-history";

function entry(overrides: Partial<AuditLogEntryResponse>): AuditLogEntryResponse {
  return {
    id: 1,
    occurredAt: "2026-11-02T09:15:00Z",
    actorId: null,
    actorDisplayName: null,
    actorRoles: [],
    action: "SIMULATION_PARAMETERS_CHANGED",
    actionLabel: "Paramètres des modèles modifiés",
    targetType: null,
    targetId: null,
    targetDisplayName: null,
    details: {},
    correlationId: null,
    previousHash: "0".repeat(64),
    hash: "ab".repeat(32),
    ...overrides,
  };
}

/** Espaces insécables du format français, remplacées pour lire les valeurs attendues. */
function plain(text: string): string {
  return text.replace(/[\u202f\u00a0]/g, " ");
}

describe("historique des paramètres de simulation (ADR-022 D11)", () => {
  it("nomme chaque réglage comme l'écran", () => {
    expect(settingLabel("mode")).toBe("Mode des données");
    expect(settingLabel("volatility")).toBe("Volatilité annuelle");
    expect(settingLabel("spreadBps")).toBe("Fourchette");
    expect(settingLabel("inconnu")).toBe("inconnu");
  });

  it("écrit chaque valeur dans l'unité de l'écran", () => {
    expect(settingValue("mode", "HISTORICAL_REPLAY")).toBe("Rejeu historique");
    expect(settingValue("replaySpeed", "1000")).toBe("×1000");
    expect(settingValue("replayStartDate", "2020-03-02")).toBe("02/03/2020");
    expect(settingValue("replayStartDate", "—")).toBe("aucune");
    expect(plain(settingValue("volatility", "0.19"))).toBe("19,00 %");
    expect(plain(settingValue("levelVolatility", "0.008"))).toBe("0,80 pt");
    expect(plain(settingValue("jumpIntensity", "0.5"))).toBe("0,50 par an");
    // Le journal ne dit pas la devise d'un prix d'équilibre
    expect(settingValue("longTermPrice", "100.15")).toBe("100,15");
    expect(plain(settingValue("defaultDailyVolume", "1000000"))).toBe("1 000 000");
    expect(settingValue("volatility", "illisible")).toBe("illisible");
  });

  it("lit « avant → après » dans les détails d'une ligne", () => {
    const changes = settingChangesOf(
      entry({ details: { volatility: "0.19 → 0.25", jumpIntensity: "0.5 → 1" } }),
    );
    expect(changes.map(({ label, before, after }) => plain(`${label} ${before} ${after}`))).toEqual(
      ["Volatilité annuelle 19,00 % 25,00 %", "Fréquence des sauts 0,50 par an 1,00 par an"],
    );
  });

  it("ne montre que les réglages changés, pas le service émetteur ni son horodatage", () => {
    // core-api ajoute « service » et « occurredAt » aux actions livrées par market-engine
    const changes = settingChangesOf(
      entry({
        details: {
          service: "market-engine",
          occurredAt: "2026-11-02T16:24:06.418369Z",
          mode: "REAL_DELAYED → SIMULATED",
        },
      }),
    );
    expect(changes).toEqual([
      { label: "Mode des données", before: "Réel différé", after: "Simulé" },
    ]);
  });

  it("dit ce que la ligne a réglé", () => {
    expect(
      settingTargetOf(entry({ targetType: "ENGINE_SETTINGS", targetId: "market-engine" })),
    ).toBe("Mode des données et rejeu");
    expect(settingTargetOf(entry({ targetType: "INSTRUMENT", targetId: "KO" }))).toBe(
      "Modèle de prix : KO",
    );
    expect(settingTargetOf(entry({ targetType: "YIELD_CURVE", targetId: "USD" }))).toBe(
      "Courbe des taux en USD",
    );
    expect(settingTargetOf(entry({ targetType: "ASSET_CLASS", targetId: "FOREX" }))).toBe(
      "Coûts d'exécution : Devises",
    );
  });
});
