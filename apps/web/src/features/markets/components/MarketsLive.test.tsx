import { act, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import {
  fakeEquityProfile,
  fakeInstrumentDetail,
  fakeMarketStatus,
  fakeQuote,
  marketHandlers,
  quoteHandlers,
} from "@/test/fake-market";
import { emitQuote, emitRealtime } from "@/test/fake-realtime";
import { findHeaderQuote } from "@/test/instrument-quote";
import { renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

describe("Cotations en direct (UI-06)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("l'écran Marchés montre le dernier cours et la variation de chaque instrument", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers(), ...quoteHandlers() });
    await renderAppAt("/markets");

    const table = await screen.findByRole("table", { name: "Instruments" });
    const coca = (await within(table).findByText("91,41")).closest('[role="row"]');
    expect(coca).toHaveTextContent("+0,25 %");
    const airbus = within(table).getByText("190,50").closest('[role="row"]');
    expect(airbus).toHaveTextContent("-1,16 %");
    expect(within(table).getByText("1,11306")).toBeInTheDocument();
    expect(screen.getAllByText("Simulé").length).toBeGreaterThan(0);
  });

  it("la fiche actif détaille la séance et dit quand le volume n'existe pas", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers(), ...quoteHandlers() });
    await renderAppAt("/markets/EURUSD");

    const card = await screen.findByRole("region", { name: "Cotation" });
    expect(await within(await findHeaderQuote()).findByText("1,11306")).toBeInTheDocument();
    // Les chiffres de la séance forment une rangée sous le graphique de l'Aperçu (EXT-230)
    const day = screen.getByRole("region", { name: "Chiffres de la séance" });
    expect(
      within(day).getByText("Clôture précédente").closest("div")?.querySelector("dd"),
    ).toHaveTextContent("1,11300");
    expect(
      within(day).getByText("Volume de la séance").closest("div")?.querySelector("dd"),
    ).toHaveTextContent("non disponible");
    // La nature du cours, une seule fois : à côté du prix, dans l'en-tête (ADR-115)
    expect(within(await findHeaderQuote()).getByText("Simulé")).toBeInTheDocument();
    expect(within(card).queryByText("Simulé")).not.toBeInTheDocument();
  });

  it("une action reçoit son volume et se met à jour en direct sur sa fiche", async () => {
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
    });
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([coca]), ...quoteHandlers() });
    await renderAppAt("/markets/KO");
    // La carte de cotation est là ; le cours est dans l'en-tête de la fiche (EXT-242)
    await screen.findByRole("region", { name: "Cotation" });
    const headerQuote = await findHeaderQuote();
    await within(headerQuote).findByText("91,41");

    await emitQuote(
      "/topic/quotes/KO",
      fakeQuote({
        price: "91.30",
        high: "91.50",
        sequence: 12,
        generatedAt: "2026-10-27T14:00:02Z",
      }),
    );

    // Le cours de l'en-tête de la fiche clignote (EXT-242 : une seule fois au premier écran)
    expect(within(headerQuote).getByText("91,30")).toHaveClass("animate-flash-down");
    // Le volume est dans la rangée des chiffres de la séance (EXT-230)
    const day = screen.getByRole("region", { name: "Chiffres de la séance" });
    expect(
      within(day).getByText("Volume de la séance").closest("div")?.querySelector("dd"),
    ).toHaveTextContent("1 234 567");
  });

  it("le badge de mode passe en direct quand l'administrateur change de mode", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers(), ...quoteHandlers() });
    await renderAppAt("/dashboard");
    const clock = await screen.findByRole("group", { name: "Horloge de séance" });
    await within(clock).findByText("Simulé");

    act(() => {
      emitRealtime("/topic/market-status", {
        mode: "HISTORICAL_REPLAY",
        source: "HISTORICAL_REPLAY",
        isSessionScheduleEnforced: true,
        tickIntervalMs: 1000,
        heartbeatAt: "2026-10-27T14:00:05Z",
      });
    });

    expect(within(clock).getByText("Rejeu")).toBeInTheDocument();
  });

  it("en rejeu, l'horloge donne la date et l'heure du passé rejoué, et sa vitesse", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers(), ...quoteHandlers() });
    await renderAppAt("/dashboard");
    const clock = await screen.findByRole("group", { name: "Horloge de séance" });
    await within(clock).findByText("Simulé");

    act(() => {
      emitRealtime("/topic/market-status", {
        mode: "HISTORICAL_REPLAY",
        source: "HISTORICAL_REPLAY",
        isSessionScheduleEnforced: true,
        tickIntervalMs: 1000,
        // Battement de cœur dans le futur : l'horloge rejouée ne peut pas encore avoir avancé
        heartbeatAt: "2099-01-01T00:00:00Z",
        replay: {
          simulatedAt: "2020-03-02T14:35:00Z",
          speed: 1000,
          startDate: "2020-03-02",
          isFinished: false,
        },
      });
    });

    // 14:35 UTC = 15:35 à Tunis (fuseau des préférences de test)
    expect(within(clock).getByLabelText("Heure rejouée : 02/03/2020 15:35:00")).toBeInTheDocument();
    expect(within(clock).getByText("×1000")).toBeInTheDocument();
  });

  it("signale un fil des prix arrêté : les prix affichés sont figés", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...quoteHandlers(undefined, fakeMarketStatus({ isFeedRunning: false })),
    });
    await renderAppAt("/dashboard");

    const clock = await screen.findByRole("group", { name: "Horloge de séance" });
    expect(await within(clock).findByText("Prix figés")).toBeInTheDocument();
  });
});
