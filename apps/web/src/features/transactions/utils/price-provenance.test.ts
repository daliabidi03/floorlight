import { describe, expect, it } from "vitest";

import { modesLabel, priceProvenanceOf } from "./price-provenance";

describe("provenance du prix d'une exécution (ADR-107, AUD-04)", () => {
  it("dit la source et le mode d'un prix enregistré", () => {
    expect(priceProvenanceOf("HISTORICAL_REPLAY", "HISTORICAL_REPLAY")).toEqual({
      isRecorded: true,
      kind: "replay",
      source: "Rejeu historique",
      mode: "Rejeu historique",
    });
  });

  it("une obligation calculée sur la courbe officielle est du Réel différé", () => {
    expect(priceProvenanceOf("COMPUTED_FROM_CURVE", "REAL_DELAYED")).toEqual({
      isRecorded: true,
      kind: "computed",
      source: "calculé sur la courbe officielle",
      mode: "Réel différé",
    });
  });

  it("ne devine jamais une source absente", () => {
    expect(priceProvenanceOf(null, null)).toEqual({
      isRecorded: false,
      label: "Source non enregistrée (avant le 18/11/2026)",
    });
  });

  it("nomme les modes d'un portefeuille mixte", () => {
    expect(modesLabel(["REAL_DELAYED", "HISTORICAL_REPLAY"])).toBe(
      "Réel différé et Rejeu historique",
    );
  });
});
