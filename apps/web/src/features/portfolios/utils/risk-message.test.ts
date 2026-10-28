import { describe, expect, it } from "vitest";

import { parseRiskMessage } from "./risk-message";

describe("Avis « mesure après l'ordre prête » (RSK-04)", () => {
  it("lit le portefeuille concerné", () => {
    expect(parseRiskMessage('{"kind":"REVIEW","portfolioId":"p-1"}')).toEqual({
      kind: "REVIEW",
      portfolioId: "p-1",
    });
  });

  it("lit le nombre d'alertes ouvertes", () => {
    expect(parseRiskMessage('{"kind":"ALERT","portfolioId":"p-1","newAlerts":2}')).toEqual({
      kind: "ALERT",
      portfolioId: "p-1",
      newAlerts: 2,
    });
  });

  it("ignore un message incomplet ou illisible", () => {
    expect(parseRiskMessage('{"kind":"REVIEW"}')).toBeNull();
    expect(parseRiskMessage('{"kind":"REVIEW","portfolioId":42}')).toBeNull();
    expect(parseRiskMessage("pas du JSON")).toBeNull();
  });
});
