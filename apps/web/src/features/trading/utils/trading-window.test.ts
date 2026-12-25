import { describe, expect, it } from "vitest";

import { closedWindowReason } from "./trading-window";

const window = { tradingOpensAt: "2026-12-01T00:00:00Z", tradingClosesAt: "2026-12-31T00:00:00Z" };

describe("closedWindowReason", () => {
  it("laisse passer un portefeuille personnel ou un concours en cours", () => {
    const personal = { tradingOpensAt: null, tradingClosesAt: null };
    expect(closedWindowReason(personal, Date.parse("2027-01-01T00:00:00Z"))).toBeNull();
    expect(closedWindowReason(window, Date.parse("2026-12-10T00:00:00Z"))).toBeNull();
  });

  it("dit pourquoi un concours terminé ou à venir n'accepte aucun ordre", () => {
    expect(closedWindowReason(window, Date.parse(window.tradingClosesAt))).toContain("terminé");
    expect(closedWindowReason(window, Date.parse("2026-11-30T00:00:00Z"))).toContain("commencé");
  });
});
