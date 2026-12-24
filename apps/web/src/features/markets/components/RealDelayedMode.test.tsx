import { act, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import {
  catalogueHandlers,
  FAKE_INSTRUMENTS,
  fakeEquityProfile,
  fakeInstrumentDetail,
  fakeMarketStatus,
  fakeQuote,
  marketHandlers,
  quoteHandlers,
} from "@/test/fake-market";
import { emitRealtime } from "@/test/fake-realtime";
import { findHeaderQuote } from "@/test/instrument-quote";
import { renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

const REAL_DELAYED = fakeMarketStatus({
  mode: "REAL_DELAYED",
  source: "REAL_DELAYED",
  realDelayed: {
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
  },
});

/** Aucun fournisseur ne répond : le fil reste en Réel différé, interrompu (EXT-56). */
const FALLING_BACK = fakeMarketStatus({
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

/** La BCT répond, Yahoo non : la plateforme reste en Réel différé. */
const FALLING_BACK_YAHOO_ONLY = fakeMarketStatus({
  mode: "REAL_DELAYED",
  source: "REAL_DELAYED",
  realDelayed: {
    providers: [
      {
        provider: "BCT",
        name: "Banque centrale de Tunisie",
        lastSuccessAt: "2026-10-27T13:55:00Z",
        fallbackReason: null,
        fallbackSince: null,
        retryAt: null,
      },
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

const TREASURY_2028: InstrumentSummary = {
  symbol: "UST-2028",
  name: "Trésor US 3,75 % 2028",
  assetClass: "BOND",
  marketCode: "BONDS_US",
  currency: "USD",
  tickSize: "0.001",
  lotSize: "1",
  isTradable: true,
  quoteProvider: null,
  quoteDelayMinutes: null,
  sector: null,
  sectorLabel: null,
  isFeatured: true,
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

  it("l'horloge signale le fil interrompu, sa raison et le prochain essai (EXT-56)", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...quoteHandlers(undefined, FALLING_BACK),
    });
    await renderAppAt("/dashboard");

    const clock = await screen.findByRole("group", { name: "Horloge de séance" });
    const label = await within(clock).findByText("Fil interrompu");
    // 14:05:12 UTC = 15:05:12 à Tunis (fuseau des préférences de test) ; la raison est sur le badge
    expect(label.closest("span[title]")).toHaveAttribute(
      "title",
      expect.stringMatching(/Yahoo Finance ne répond plus.*Prochain essai à 15:05:12\./),
    );
  });

  it("un état publié sans fournisseur efface le fil interrompu affiché (retour au mode Simulé)", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...quoteHandlers(undefined, FALLING_BACK),
    });
    await renderAppAt("/dashboard");
    const clock = await screen.findByRole("group", { name: "Horloge de séance" });
    await within(clock).findByText("Fil interrompu");

    act(() => {
      emitRealtime("/topic/market-status", {
        mode: "SIMULATED",
        source: "SIMULATED",
        isSessionScheduleEnforced: true,
        tickIntervalMs: 1000,
        heartbeatAt: "2026-10-27T14:00:05Z",
      });
    });

    expect(within(clock).queryByText("Fil interrompu")).not.toBeInTheDocument();
    expect(within(clock).getByText("Simulé")).toBeInTheDocument();
  });

  it("une obligation reste marquée « Simulé » quand la plateforme est en Réel différé", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...catalogueHandlers([...FAKE_INSTRUMENTS, TREASURY_2028]),
      ...quoteHandlers([KO_REAL, BOND_SIMULATED], REAL_DELAYED),
    });
    await renderAppAt("/markets");

    const table = await screen.findByRole("table", { name: "Instruments" });
    const bond = (await within(table).findByText("98,512")).closest('[role="row"]');
    const coca = within(table).getByText("91,62").closest('[role="row"]');
    expect(bond).toHaveTextContent("Simulé");
    expect(coca).not.toHaveTextContent("Simulé");
    expect(screen.getAllByRole("note")[0]).toHaveTextContent("Prix réels de sources publiques");
  });

  it("chaque ligne de la liste dit le délai de sa cotation, ou pourquoi elle est simulée", async () => {
    const airbusReal = fakeQuote({
      symbol: "AIR",
      price: "192.74",
      quotedAt: "2026-10-27T13:44:00Z",
      source: "REAL_DELAYED",
    });
    const euroReal = fakeQuote({
      symbol: "EURUSD",
      price: "1.11300",
      quotedAt: "2026-10-27T13:59:59Z",
      source: "REAL_DELAYED",
    });
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...catalogueHandlers([...FAKE_INSTRUMENTS, TREASURY_2028]),
      ...quoteHandlers([KO_REAL, airbusReal, euroReal, BOND_SIMULATED], FALLING_BACK_YAHOO_ONLY),
    });
    await renderAppAt("/markets");

    const table = await screen.findByRole("table", { name: "Instruments" });
    const row = async (price: string) =>
      (await within(table).findByText(price)).closest('[role="row"]');
    expect(await row("192,74")).toHaveTextContent("délai Yahoo : 15 min");
    expect(await row("1,11300")).toHaveTextContent("délai Yahoo : aucun");
    // Yahoo ne publie pas le délai du NYSE : la ligne le dit, la fiche donne l'heure du cours
    expect(await row("91,62")).toHaveTextContent("délai Yahoo : non publié");
    expect(await row("98,512")).toHaveTextContent("Simulé");
  });

  it("la fiche d'un cours réel donne son heure sur sa place et le badge Réel différé", async () => {
    const coca = fakeInstrumentDetail({
      symbol: "KO",
      name: "Coca-Cola",
      assetClass: "EQUITY",
      currency: "USD",
      tickSize: "0.01",
      currencyPair: null,
      equity: fakeEquityProfile({
        sector: "CONSUMER_STAPLES",
        sectorLabel: "Consommation de base",
      }),
      quoteDelayMinutes: null,
    });
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers([coca]),
      ...quoteHandlers([KO_REAL], REAL_DELAYED),
    });
    await renderAppAt("/markets/KO");

    const card = await screen.findByRole("region", { name: "Cotation" });
    const header = await findHeaderQuote();
    expect(await within(header).findByText("91,62")).toBeInTheDocument();
    expect(within(header).getByText("Réel différé")).toBeInTheDocument();
    // 13:45 UTC = 14:45 à Tunis ; reçu à 14:00:01 UTC = 15:00:01. Yahoo ne publie pas le délai
    // du NYSE : l'écran le dit et donne l'heure du cours
    expect(card).toHaveTextContent("Mis à jour à 15:00:01");
    expect(card).toHaveTextContent(
      "Yahoo Finance ne publie pas le délai de cette place : cours du 27/10/2026 14:45:00.",
    );
  });
});

describe("Paires du dinar : cours officiel de la BCT (ADR-010)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("la fiche USD/TND date le cours officiel de sa journée, et la plateforme reste réelle si Yahoo seul est en repli", async () => {
    const dinar = fakeInstrumentDetail({
      symbol: "USDTND",
      name: "Dollar américain / Dinar tunisien",
      currency: "TND",
      tickSize: "0.0001",
      currencyPair: { baseCurrency: "USD", quoteCurrency: "TND" },
      quoteProvider: "BCT",
      quoteDelayMinutes: null,
    });
    const official = fakeQuote({
      symbol: "USDTND",
      price: "2.9997",
      quotedAt: "2026-10-25T23:00:00Z",
      source: "REAL_DELAYED",
    });
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers([dinar]),
      ...quoteHandlers([official], FALLING_BACK_YAHOO_ONLY),
    });
    await renderAppAt("/markets/USDTND");

    const card = await screen.findByRole("region", { name: "Cotation" });
    expect(await within(await findHeaderQuote()).findByText("2,9997")).toBeInTheDocument();
    expect(card).toHaveTextContent(
      "Cours officiel de la Banque centrale de Tunisie, journée du 26/10/2026",
    );
    // Tout va bien : le bandeau dit d'où viennent les prix, sans pastille d'alerte dans la barre
    expect(screen.getAllByRole("note")[0]).toHaveTextContent("Prix réels de sources publiques");
    const clock = screen.getByRole("group", { name: "Horloge de séance" });
    expect(within(clock).queryByText(/interrompu/)).toBeNull();
  });
});
