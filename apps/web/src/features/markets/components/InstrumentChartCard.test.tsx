import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { fakeMarketSignals } from "@/test/fake-ai";
import { currentChart, fakeCharts } from "@/test/fake-chart";
import {
  AIRBUS_DAILY_CANDLES,
  AIRBUS_MINUTE_CANDLES,
  candleHandlers,
  FAKE_MARKETS,
  fakeEquityProfile,
  fakeInstrumentDetail,
  fakeQuote,
  indicatorHandlers,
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
  equity: fakeEquityProfile({
    sector: "INDUSTRIALS",
    sectorLabel: "Industrie",
    activity: "Aéronautique et défense",
  }),
});

/** Intl fr-FR sépare par des espaces insécables : on les compare à des espaces simples. */
function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

async function openAirbus(
  requests: URLSearchParams[] = [],
  indicatorRequests: URLSearchParams[] = [],
  otherHandlers: Record<string, FakeHandler> = {},
) {
  stubPlatform({
    ...sessionHandlers(TRADER),
    ...marketHandlers([AIRBUS]),
    ...quoteHandlers([fakeQuote({ symbol: "AIR", price: "190.50", volume: 300_000 })]),
    ...candleHandlers("AIR", { D1: AIRBUS_DAILY_CANDLES, M1: AIRBUS_MINUTE_CANDLES }, requests),
    ...indicatorHandlers("AIR", indicatorRequests),
    ...otherHandlers,
  });
  await renderAppAt("/markets/AIR?onglet=graphique");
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
    await openAirbus(requests);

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
    // La licence de chaque source s'ouvre derrière ⓘ (EXT-231)
    expect(
      within(sources).getByRole("button", {
        name: "C'est quoi : Licence : Yahoo Finance (graphique journalier)",
      }),
    ).toBeInTheDocument();
    expect(
      header.getByText(/En EUR, une bougie par 1 jour, du 22\/10\/2026 au 27\/10\/2026/),
    ).toBeInTheDocument();
    // 190,50 / 170,20 - 1 = +11,93 %
    // Le mouvement d'abord ; la période et les extrêmes derrière ⓘ (EXT-87)
    expect(normalizeSpaces(header.getByText(/le cours a progressé/).textContent)).toBe(
      "À retenir : le cours a progressé de +11,93 %, de 170,20 à 190,50 EUR.",
    );
    expect(header.getByRole("button", { name: /C'est quoi : À retenir/ })).toBeInTheDocument();
  });

  it("garde une largeur d'échelle de prix fixe pendant le chargement : rien ne bouge (NFR-03)", async () => {
    await openAirbus([]);

    await chartCard();
    await waitFor(() => {
      expect(currentChart().series[0]?.data).toHaveLength(4);
    });
    // L'échelle passait de 76 à 68 px puis à 76 en chargeant (décalage de la fiche publique d'une
    // obligation, parcours réel du 19/11) : sa largeur minimale couvre les étiquettes
    const scale = currentChart().options[0]?.rightPriceScale as { minimumWidth?: number };
    expect(scale.minimumWidth).toBeGreaterThanOrEqual(80);
  });

  it("change d'unité de temps et prolonge la bougie en cours à chaque cotation reçue", async () => {
    const user = userEvent.setup();
    const requests: URLSearchParams[] = [];
    await openAirbus(requests);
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
    await openAirbus();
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
    await openAirbus();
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

  it("repère les séances inhabituelles sur les bougies d'un jour, pas sur les autres", async () => {
    const [candle] = AIRBUS_DAILY_CANDLES;
    if (candle === undefined) {
      throw new Error("Bougies de test absentes");
    }
    const day = candle.time.slice(0, 10);
    const [anomaly] = fakeMarketSignals().anomalies;
    if (anomaly === undefined) {
      throw new Error("Anomalie de test absente");
    }
    await openAirbus([], [], {
      "GET /api/v1/ai/market-signals/AIR": () =>
        jsonResponse(200, fakeMarketSignals({ anomalies: [{ ...anomaly, day }] })),
    });
    const user = userEvent.setup();
    const card = await chartCard();

    await waitFor(() => {
      expect(currentChart().series[0]?.markers).toHaveLength(1);
    });
    expect(currentChart().series[0]?.markers[0]).toMatchObject({
      position: "aboveBar",
      shape: "circle",
      text: "!",
    });

    await user.click(within(card).getByRole("radio", { name: "1 minute" }));

    await waitFor(() => {
      expect(currentChart().series[0]?.markers).toEqual([]);
    });
  });

  it("explique une unité de temps sans bougie", async () => {
    const user = userEvent.setup();
    await openAirbus();
    await chartCard();

    await user.click(screen.getByRole("radio", { name: "1 heure" }));

    expect(await screen.findByText("Aucune bougie pour cette unité de temps")).toBeInTheDocument();
    expect(screen.getByText(/revenez pendant sa séance, ou choisissez « 1 j »/)).toBeVisible();
  });

  it("n'invite pas à choisir « 1 j » quand l'unité journalière ou plus longue est vide", async () => {
    // Ex. un rejeu qui vient de commencer : aucune journée n'est encore terminée
    const user = userEvent.setup();
    await openAirbus();
    await chartCard();

    await user.click(screen.getByRole("radio", { name: "1 mois" }));

    expect(await screen.findByText("Aucune bougie pour cette unité de temps")).toBeInTheDocument();
    expect(screen.queryByText(/choisissez « 1 j »/)).not.toBeInTheDocument();
    expect(
      screen.getByText(/aucune journée de cet instrument n'est encore terminée/),
    ).toBeVisible();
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
    await renderAppAt("/markets/AIR?onglet=graphique");

    expect(
      await screen.findByText(/Le moteur de marché est momentanément indisponible/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });

  describe("indicateurs techniques (ANA-01)", () => {
    async function chooseIndicators(...labels: string[]) {
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: /^Indicateurs \(/ }));
      for (const label of labels) {
        await user.click(screen.getByRole("checkbox", { name: label }));
      }
      await user.keyboard("{Escape}");
      return user;
    }

    it("superpose la moyenne aux prix et donne au RSI son panneau, avec ses seuils 30 et 70", async () => {
      const indicatorRequests: URLSearchParams[] = [];
      await openAirbus([], indicatorRequests);
      await chartCard();

      await chooseIndicators("Moyenne mobile 20", "RSI 14");

      await waitFor(() => {
        expect(currentChart().series.map((series) => [series.type, series.pane])).toEqual([
          ["Candlestick", 0],
          ["Histogram", 1], // volumes
          ["Line", 0], // SMA 20 sur les prix
          ["Line", 2], // RSI 14 dans son panneau
        ]);
      });
      expect(indicatorRequests.at(-1)?.getAll("specs")).toEqual(["SMA:20", "RSI:14"]);
      const rsiSeries = currentChart().series[3];
      expect(rsiSeries?.priceLines.map((line) => line.price)).toEqual([70, 30]);
      await waitFor(() => {
        expect(rsiSeries?.data).toHaveLength(4);
      });
      const legend = screen.getByRole("list", { name: "Indicateurs affichés" });
      expect(normalizeSpaces(legend.textContent)).toContain("Moyenne mobile 20186,20");
      expect(normalizeSpaces(legend.textContent)).toContain("RSI 1472,3 (surachat)");
    });

    it("explique chaque indicateur et le retire d'un clic", async () => {
      await openAirbus();
      await chartCard();
      const user = await chooseIndicators("MACD (12, 26, 9)");
      const legend = await screen.findByRole("list", { name: "Indicateurs affichés" });

      // Définition du glossaire central, puis le réglage propre à ce choix
      await user.click(
        within(legend).getByRole("button", { name: "C'est quoi : MACD (12, 26, 9) ?" }),
      );
      expect(
        await screen.findByText(/Écart entre une moyenne rapide et une moyenne lente/),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Ici : moyennes de 12 et 26 bougies, ligne de signal sur 9."),
      ).toBeInTheDocument();
      await user.keyboard("{Escape}");
      await user.click(within(legend).getByRole("button", { name: "Retirer MACD (12, 26, 9)" }));

      expect(screen.queryByRole("list", { name: "Indicateurs affichés" })).not.toBeInTheDocument();
      await waitFor(() => {
        expect(currentChart().series.map((series) => series.type)).toEqual([
          "Candlestick",
          "Histogram",
        ]);
      });
    });

    it("signale des indicateurs indisponibles sans cacher le graphique", async () => {
      stubPlatform({
        ...sessionHandlers(TRADER),
        ...marketHandlers([AIRBUS]),
        ...quoteHandlers(),
        ...candleHandlers("AIR", { D1: AIRBUS_DAILY_CANDLES }),
        "GET /api/v1/market/instruments/AIR/indicators": () =>
          jsonResponse(503, {
            status: 503,
            code: "SERVICE_UNAVAILABLE",
            detail: "Le moteur de marché est momentanément indisponible.",
          }),
      });
      await renderAppAt("/markets/AIR?onglet=graphique");
      await chartCard();

      await chooseIndicators("RSI 14");

      expect(await screen.findByText("Indicateurs indisponibles")).toBeInTheDocument();
      expect(currentChart().series[0]?.data).toHaveLength(4); // le prix reste affiché
    });

    it("propose 4 indicateurs au plus à la fois", async () => {
      await openAirbus();
      await chartCard();

      await chooseIndicators("Moyenne mobile 20", "Moyenne mobile 50", "RSI 14", "ATR 14");
      await userEvent.setup().click(screen.getByRole("button", { name: "Indicateurs (4)" }));

      expect(screen.getByRole("checkbox", { name: "MACD (12, 26, 9)" })).toBeDisabled();
      expect(screen.getByRole("checkbox", { name: "ATR 14" })).toBeChecked();
    });
  });
});
