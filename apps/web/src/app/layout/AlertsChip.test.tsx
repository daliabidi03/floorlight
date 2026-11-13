import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { marketHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const WAITING = {
  id: "a-1",
  symbol: "AAPL",
  direction: "BELOW",
  threshold: 150,
  createdAt: "2026-11-09T09:00:00Z",
  triggeredAt: null,
  triggerPrice: null,
};

describe("la puce des alertes de la barre du haut (EXT-89)", () => {
  it("son nom accessible commence par son texte visible et s'accorde au nombre (WCAG 2.5.3)", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      ...marketHandlers(),
      "GET /api/v1/me/price-alerts": () => jsonResponse(200, [WAITING]),
    });
    await renderAppAt("/markets");

    const chip = await screen.findByRole("link", { name: "1 alerte de prix en attente" });
    expect(chip).toHaveAttribute("href", "/notifications");
    expect(chip).not.toHaveAttribute("aria-label");
  });
});
