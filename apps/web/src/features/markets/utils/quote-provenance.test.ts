import { describe, expect, it } from "vitest";

import { quoteProvenanceText } from "./quote-provenance";

const NONE = { quoteDelayMinutes: null, simulatedReason: null };

describe("provenance des cours d'un instrument (EXT-242, V-39)", () => {
  it("dit qu'un prix d'obligation est calculé sur la courbe officielle, pas une source réelle", () => {
    const text = quoteProvenanceText({ ...NONE, quoteProvider: "OFFICIAL_CURVE" });
    expect(text).toBe("Prix calculé sur la courbe officielle des taux, une fois par jour ouvré");
    expect(text).not.toMatch(/délai non publié/);
  });

  it("donne le délai de Yahoo, ou dit qu'il n'est pas publié, jamais « temps réel »", () => {
    expect(quoteProvenanceText({ ...NONE, quoteProvider: "YAHOO_FINANCE" })).toBe(
      "Yahoo Finance, délai de cette place non publié",
    );
    expect(
      quoteProvenanceText({ ...NONE, quoteProvider: "YAHOO_FINANCE", quoteDelayMinutes: 0 }),
    ).toBe("Yahoo Finance, sans délai annoncé, relevé par intervalles");
    expect(
      quoteProvenanceText({ ...NONE, quoteProvider: "YAHOO_FINANCE", quoteDelayMinutes: 15 }),
    ).toBe("Yahoo Finance, différé de 15 min");
  });

  it("nomme la BCT et dit la raison d'un prix toujours simulé", () => {
    expect(quoteProvenanceText({ ...NONE, quoteProvider: "BCT" })).toBe(
      "Cours officiel de la Banque centrale de Tunisie, un par jour",
    );
    expect(
      quoteProvenanceText({
        quoteProvider: null,
        quoteDelayMinutes: null,
        simulatedReason: "Aucune source autorisée.",
      }),
    ).toBe("Toujours simulé : Aucune source autorisée.");
  });
});
