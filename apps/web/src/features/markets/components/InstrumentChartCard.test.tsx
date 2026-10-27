import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { currentChart, fakeCharts } from "@/test/fake-chart";
import {
  AIRBUS_DAILY_CANDLES,
  AIRBUS_MINUTE_CANDLES,
  candleHandlers,
  FAKE_MARKETS,
  fakeInstrumentDetail,
  fakeQuote,
  marketHandlers,
  quoteHandlers,
} from "@/test/fake-market";
import { emitRealtime } from "@/test/fake-realtime";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

const AIRBUS = fakeInstrumentDetail({
  symbol: "AIR",
  name: "Airbus",
  assetClass: "EQUITY",
  marketCode: "EURONEXT_PARIS",
  currency: "EUR",
  tickSize: "0.01",
  description: "Action.",
  market: FAKE_MARKETS[1],
  currencyPair: null,
  equity: { sector: "Aéronautique et défense" },
});

/** Intl fr-FR sépare par des espaces insécables : on les compare à des espaces simples. */
function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

function openAirbus(requests: URLSearchParams[] = []) {
  stubPlatform({
    ...sessionHandlers(TRADER),
    ...marketHandlers([AIRBUS]),
    ...quoteHandlers([fakeQuote({ symbol: "AIR", price: "190.50", volume: 300_000 })]),
    ...candleHandlers("AIR", { D1: AIRBUS_DAILY_CANDLES, M1: AIRBUS_MINUTE_CANDLES }, requests),
  });
  renderAppAt("/markets/AIR");
}

async function chartCard(): Promise<HTMLElement> {
  const heading = await screen.findByRole("heading", { name: "Cours de Airbus" });
  const card = heading.closest("section");
  if (card === null) {
    throw new Error("Carte du graphique introuvable");
  }
  return card;
}

describe("Graphique de la fiche actif (UI-07)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("dessine les bougies journalières, cite chaque source et résume la période", async () => {
    const requests: URLSearchParams[] = [];
    openAirbus(requests);

    const card = await chartCard();
    await waitFor(() => {
      expect(currentChart().series[0]?.data).toHaveLength(4);
    });
    expect(requests[0]?.get("timeframe")).toBe("D1");
    expect(requests[0]?.get("limit")).toBe("1300");
    const chart = currentChart();
    expect(chart.series.map((series) => series.type)).toEqual(["Candlestick", "Histogram"]);
    expect(chart.series[0]?.data[0]).toEqual({
      time: Date.UTC(2026, 9, 22) / 1_000,
      open: 170.2,
      high: 176.1,
      low: 169.8,
      close: 175,
    });
    // Données réelles et simulées sur le même graphique : deux badges, deux sources citées
    const header = within(card);
    expect(header.getByText("Historique réel")).toBeInTheDocument();
    expect(header.getByText("Simulé")).toBeInTheDocument();
    const sources = header.getByRole("list", { name: "Sources des données" });
    expect(sources).toHaveTextContent("Yahoo Finance (graphique journalier)");
    expect(sources).toHaveTextContent("récupéré le 27/10/2026 23:58"); // 22:58 UTC à Tunis (UTC+1)
    expect(sources).toHaveTextContent("usage personnel");
    expect(
      header.getByText(/En EUR, une bougie par 1 jour, du 22\/10\/2026 au 27\/10\/2026/),
    ).toBeInTheDocument();
    // 190,50 / 170,20 - 1 = +11,93 %
    expect(normalizeSpaces(header.getByText(/le cours a progressé/).textContent)).toBe(
      "À retenir : Du 22/10/2026 au 27/10/2026, le cours a progressé de +11,93 %, " +
        "de 170,20 à 190,50 EUR " +
        "(plus haut 193,60, plus bas 168,40).",
    );
  });

  it("change d'unité de temps et prolonge la bougie en cours à chaque cotation reçue", async () => {
    const user = userEvent.setup();
    const requests: URLSearchParams[] = [];
    openAirbus(requests);
    await chartCard();

    await user.click(screen.getByRole("radio", { name: "1 minute" }));

    await waitFor(() => {
      expect(currentChart().series[0]?.data).toHaveLength(2);
    });
    expect(requests.at(-1)?.get("timeframe")).toBe("M1");
    // Volume de la séance : 300 000 (photo), puis 300 120 → 120 échangés pendant ce tick
    emitRealtime(
      "/topic/quotes/AIR",
      fakeQuote({
        symbol: "AIR",
        price: "190.80",
        volume: 300_120,
        sequence: 11,
        generatedAt: "2026-10-27T14:00:30Z",
      }),
    );

    await waitFor(() => {
      expect(currentChart().series[0]?.updates.at(-1)).toEqual({
        time: Date.UTC(2026, 9, 27, 14) / 1_000,
        open: 190.45,
        high: 190.8,
        low: 190.4,
        close: 190.8,
      });
    });
    expect(currentChart().series[1]?.updates.at(-1)).toMatchObject({ value: 1_120 });
  });

  it("passe en ligne, sans volume pour une unité qui n'en a pas", async () => {
    const user = userEvent.setup();
    openAirbus();
    await chartCard();
    await waitFor(() => {
      expect(currentChart().series[0]?.data).toHaveLength(4);
    });

    await user.click(screen.getByRole("radio", { name: "Ligne" }));

    await waitFor(() => {
      expect(currentChart().series[0]?.type).toBe("Line");
    });
    expect(currentChart().series[0]?.data.at(-1)).toEqual({
      time: Date.UTC(2026, 9, 27) / 1_000,
      value: 190.5,
    });
    expect(fakeCharts[0]?.isRemoved).toBe(true); // l'ancien graphique est libéré
  });

  it("zoome au clavier et revient aux dernières bougies", async () => {
    const user = userEvent.setup();
    openAirbus();
    await chartCard();
    await waitFor(() => {
      expect(currentChart().visibleRange).toEqual({ from: 0, to: 4 });
    });

    await user.click(screen.getByRole("button", { name: "Zoom avant" }));
    expect(currentChart().visibleRange).toEqual({ from: -6, to: 4 }); // 10 bougies au moins
    await user.click(screen.getByRole("button", { name: "Zoom arrière" }));
    expect(currentChart().visibleRange).toEqual({ from: -16, to: 4 });
    await user.click(screen.getByRole("button", { name: "Ajuster" }));
    expect(currentChart().visibleRange).toEqual({ from: 0, to: 4 });
  });

  it("explique une unité de temps sans bougie", async () => {
    const user = userEvent.setup();
    openAirbus();
    await chartCard();

    await user.click(screen.getByRole("radio", { name: "1 heure" }));

    expect(await screen.findByText("Aucune bougie pour cette unité de temps")).toBeInTheDocument();
  });

  it("propose de réessayer quand le moteur de marché ne répond pas", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers([AIRBUS]),
      ...quoteHandlers(),
      "GET /api/v1/market/instruments/AIR/candles": () =>
        jsonResponse(503, {
          status: 503,
          code: "SERVICE_UNAVAILABLE",
          detail: "Le moteur de marché est momentanément indisponible.",
        }),
    });
    renderAppAt("/markets/AIR");

    expect(
      await screen.findByText(/Le moteur de marché est momentanément indisponible/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });
});
