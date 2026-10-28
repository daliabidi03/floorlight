import { act, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import {
  FAKE_INSTRUMENTS,
  fakeInstrumentDetail,
  fakeMarketStatus,
  fakeQuote,
  marketHandlers,
  quoteHandlers,
} from "@/test/fake-market";
import { emitRealtime } from "@/test/fake-realtime";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

const REAL_DELAYED = fakeMarketStatus({
  mode: "REAL_DELAYED",
  source: "REAL_DELAYED",
  realDelayed: {
    provider: "Yahoo Finance",
    lastSuccessAt: "2026-10-27T14:00:00Z",
    fallbackReason: null,
    fallbackSince: null,
    retryAt: null,
  },
});

const FALLING_BACK = fakeMarketStatus({
  mode: "REAL_DELAYED",
  source: "SIMULATED",
  realDelayed: {
    provider: "Yahoo Finance",
    lastSuccessAt: "2026-10-27T14:00:00Z",
    fallbackReason: "UNAVAILABLE",
    fallbackSince: "2026-10-27T14:00:12Z",
    retryAt: "2026-10-27T14:05:12Z",
  },
});

const TREASURY_2028: InstrumentSummary = {
  symbol: "UST-2028",
  name: "Trésor US 3,75 % 2028",
  assetClass: "BOND",
  marketCode: "BONDS_US",
  currency: "USD",
  tickSize: "0.001",
  lotSize: "1",
  isTradable: true,
};

/** Coca-Cola coté par le fournisseur, cours de 13:45 UTC reçu à 14:00:01 ; l'obligation, simulée. */
const KO_REAL = fakeQuote({
  price: "91.62",
  generatedAt: "2026-10-27T14:00:01Z",
  quotedAt: "2026-10-27T13:45:00Z",
  source: "REAL_DELAYED",
});
const BOND_SIMULATED = fakeQuote({ symbol: "UST-2028", price: "98.512" });

describe("Mode Réel différé (OBJ-03, ADR-007 D17)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("l'horloge signale le repli sur le mode Simulé, sa raison et le prochain essai", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...quoteHandlers(undefined, FALLING_BACK),
    });
    renderAppAt("/dashboard");

    const clock = await screen.findByRole("group", { name: "Horloge de séance" });
    const badge = await within(clock).findByText("Simulé (repli)");
    // 14:05:12 UTC = 15:05:12 à Tunis (fuseau des préférences de test)
    expect(badge).toHaveAttribute(
      "title",
      expect.stringMatching(/le fournisseur ne répond plus.*Prochain essai à 15:05:12\./),
    );
  });

  it("un état publié sans fournisseur efface le repli affiché (retour au mode Simulé)", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...quoteHandlers(undefined, FALLING_BACK),
    });
    renderAppAt("/dashboard");
    const clock = await screen.findByRole("group", { name: "Horloge de séance" });
    await within(clock).findByText("Simulé (repli)");

    act(() => {
      emitRealtime("/topic/market-status", {
        mode: "SIMULATED",
        source: "SIMULATED",
        isSessionScheduleEnforced: true,
        tickIntervalMs: 1000,
        heartbeatAt: "2026-10-27T14:00:05Z",
      });
    });

    expect(within(clock).queryByText("Simulé (repli)")).not.toBeInTheDocument();
    expect(within(clock).getByText("Simulé")).toBeInTheDocument();
  });

  it("une obligation reste marquée « Simulé » quand la plateforme est en Réel différé", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      "GET /api/v1/market/instruments": () =>
        jsonResponse(200, [...FAKE_INSTRUMENTS, TREASURY_2028]),
      ...quoteHandlers([KO_REAL, BOND_SIMULATED], REAL_DELAYED),
    });
    renderAppAt("/markets");

    const table = await screen.findByRole("table", { name: "Tous les instruments" });
    const bond = (await within(table).findByText("98,512")).closest("tr");
    const coca = within(table).getByText("91,62").closest("tr");
    expect(bond).toHaveTextContent("Simulé");
    expect(coca).not.toHaveTextContent("Simulé");
    expect(screen.getByText("Prix en direct")).toHaveTextContent("Réel différé");
  });

  it("la fiche d'un cours réel donne son heure sur sa place et le badge Réel différé", async () => {
    const coca = fakeInstrumentDetail({
      symbol: "KO",
      name: "Coca-Cola",
      assetClass: "EQUITY",
      currency: "USD",
      tickSize: "0.01",
      currencyPair: null,
      equity: { sector: "Consommation de base" },
    });
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers([coca]),
      ...quoteHandlers([KO_REAL], REAL_DELAYED),
    });
    renderAppAt("/markets/KO");

    const card = await screen.findByRole("region", { name: "Cotation" });
    expect(await within(card).findByText("91,62")).toBeInTheDocument();
    expect(within(card).getByText("Réel différé")).toBeInTheDocument();
    // 13:45 UTC = 14:45 à Tunis ; reçu à 14:00:01 UTC = 15:00:01
    expect(card).toHaveTextContent(
      /Mis à jour à 15:00:01 · cours de 14:45:00 sur sa place, différé par le fournisseur/,
    );
  });
});
