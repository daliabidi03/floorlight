import type { QuoteResponse } from "@/shared/lib/api/generated/core-api";
import type {
  CandleResponse,
  CandlesResponse,
  DataSourceResponse,
  EngineSettingsResponse,
  EngineSettingsUpdate,
  IndicatorResponse,
  IndicatorsResponse,
  InstrumentDetail,
  InstrumentSummary,
  MarketResponse,
  MarketStatusResponse,
  Timeframe,
} from "@/shared/lib/api/generated/market-engine";

import { type FakeHandler, sentJson } from "./fake-api";
import { jsonResponse } from "./render";

/**
 * Réponses du moteur de marché pour les tests de l'interface (le serveur n'est pas démarré) :
 * un extrait du vrai catalogue, à l'instant du mardi 27/10/2026 14:00 UTC.
 */
export function fakeMarket(overrides: Partial<MarketResponse> = {}): MarketResponse {
  return {
    code: "NYSE",
    name: "New York Stock Exchange",
    timezone: "America/New_York",
    sessionState: "OPEN",
    nextChangeAt: "2026-10-27T20:00:00Z",
    nextSessionState: "CLOSED",
    sessions: [{ opens: "MON 09:30", closes: "MON 16:00", preOpenMinutes: 180 }],
    ...overrides,
  };
}

export const FAKE_MARKETS: MarketResponse[] = [
  fakeMarket(),
  fakeMarket({
    code: "EURONEXT_PARIS",
    name: "Euronext Paris",
    timezone: "Europe/Paris",
    sessionState: "CLOSED",
    nextChangeAt: "2026-10-28T06:15:00Z",
    nextSessionState: "PRE_OPEN",
  }),
  fakeMarket({
    code: "FOREX",
    name: "Marché des changes (Forex, de gré à gré)",
    nextChangeAt: "2026-10-30T21:00:00Z",
    sessions: [{ opens: "SUN 17:00", closes: "FRI 17:00", preOpenMinutes: 0 }],
  }),
];

export const FAKE_INSTRUMENTS: InstrumentSummary[] = [
  {
    symbol: "KO",
    name: "Coca-Cola",
    assetClass: "EQUITY",
    marketCode: "NYSE",
    currency: "USD",
    tickSize: "0.01",
    lotSize: "1",
  },
  {
    symbol: "AIR",
    name: "Airbus",
    assetClass: "EQUITY",
    marketCode: "EURONEXT_PARIS",
    currency: "EUR",
    tickSize: "0.01",
    lotSize: "1",
  },
  {
    symbol: "EURUSD",
    name: "Euro / Dollar américain",
    assetClass: "FOREX",
    marketCode: "FOREX",
    currency: "USD",
    tickSize: "0.00001",
    lotSize: "1",
  },
];

export function fakeInstrumentDetail(overrides: Partial<InstrumentDetail> = {}): InstrumentDetail {
  return {
    symbol: "EURUSD",
    name: "Euro / Dollar américain",
    assetClass: "FOREX",
    marketCode: "FOREX",
    currency: "USD",
    tickSize: "0.00001",
    lotSize: "1",
    description: "Paire de devises : prix d'1 EUR exprimé en USD.",
    market: FAKE_MARKETS[2] ?? fakeMarket(),
    equity: null,
    bond: null,
    currencyPair: { baseCurrency: "EUR", quoteCurrency: "USD" },
    commodity: null,
    ...overrides,
  };
}

/** Le moteur de marché répond : places, catalogue et fiches. */
export function marketHandlers(
  details: InstrumentDetail[] = [fakeInstrumentDetail()],
): Record<string, FakeHandler> {
  const handlers: Record<string, FakeHandler> = {
    "GET /api/v1/market/markets": () => jsonResponse(200, FAKE_MARKETS),
    "GET /api/v1/market/instruments": () => jsonResponse(200, FAKE_INSTRUMENTS),
  };
  for (const detail of details) {
    handlers[`GET /api/v1/market/instruments/${detail.symbol}`] = () => jsonResponse(200, detail);
  }
  return handlers;
}

export function fakeQuote(overrides: Partial<QuoteResponse> = {}): QuoteResponse {
  return {
    symbol: "KO",
    price: "91.41",
    previousClose: "91.18",
    open: "91.20",
    high: "91.50",
    low: "91.10",
    change: "0.23",
    changeRatio: "0.002522",
    volume: 1_234_567,
    sequence: 10,
    generatedAt: "2026-10-27T14:00:00Z",
    source: "SIMULATED",
    ...overrides,
  };
}

export const FAKE_QUOTES: QuoteResponse[] = [
  fakeQuote(),
  fakeQuote({
    symbol: "AIR",
    price: "190.50",
    previousClose: "192.74",
    change: "-2.24",
    changeRatio: "-0.011622",
  }),
  fakeQuote({
    symbol: "EURUSD",
    price: "1.11306",
    previousClose: "1.11300",
    change: "0.00006",
    changeRatio: "0.000054",
    volume: 0,
  }),
];

export function fakeMarketStatus(
  overrides: Partial<MarketStatusResponse> = {},
): MarketStatusResponse {
  return {
    mode: "SIMULATED",
    source: "SIMULATED",
    isFeedRunning: true,
    isSessionScheduleEnforced: true,
    tickIntervalMs: 1000,
    heartbeatAt: "2026-10-27T14:00:00Z",
    replay: null,
    ...overrides,
  };
}

/** Cotations (core-api) et état du fil des prix (market-engine). */
export function quoteHandlers(
  quotes: QuoteResponse[] = FAKE_QUOTES,
  status: MarketStatusResponse = fakeMarketStatus(),
): Record<string, FakeHandler> {
  return {
    "GET /api/v1/quotes": () => jsonResponse(200, quotes),
    "GET /api/v1/market/status": () => jsonResponse(200, status),
  };
}

export const YAHOO_SOURCE: DataSourceResponse = {
  code: "YAHOO_FINANCE",
  name: "Yahoo Finance (graphique journalier)",
  url: "https://finance.yahoo.com",
  licence: "Conditions d'utilisation de Yahoo : usage personnel",
  retrievedAt: "2026-10-27T22:58:00Z",
};

export const SIMULATED_SOURCE: DataSourceResponse = {
  code: "SIMULATED",
  name: "Moteur de marché Floorlight (mode Simulé)",
  url: null,
  licence: "Données produites par un modèle mathématique (ADR-007 D5)",
  retrievedAt: null,
};

/** Airbus : trois journées réelles (Yahoo), puis la journée du moteur (Simulé). */
export const AIRBUS_DAILY_CANDLES: CandleResponse[] = [
  {
    time: "2026-10-22T00:00:00Z",
    open: "170.20",
    high: "176.10",
    low: "169.80",
    close: "175.00",
    volume: 1_200_000,
    source: "YAHOO_FINANCE",
  },
  {
    time: "2026-10-23T00:00:00Z",
    open: "175.00",
    high: "175.40",
    low: "168.40",
    close: "172.00",
    volume: 1_500_000,
    source: "YAHOO_FINANCE",
  },
  {
    time: "2026-10-26T00:00:00Z",
    open: "172.00",
    high: "193.60",
    low: "171.50",
    close: "193.40",
    volume: 2_100_000,
    source: "YAHOO_FINANCE",
  },
  {
    time: "2026-10-27T00:00:00Z",
    open: "192.74",
    high: "192.90",
    low: "190.10",
    close: "190.50",
    volume: 300_000,
    source: "SIMULATED",
  },
];

/** Bougies d'une minute, la dernière à 14:00 UTC (heure des cotations simulées des tests). */
export const AIRBUS_MINUTE_CANDLES: CandleResponse[] = [
  {
    time: "2026-10-27T13:59:00Z",
    open: "190.40",
    high: "190.60",
    low: "190.30",
    close: "190.45",
    volume: 2_000,
    source: "SIMULATED",
  },
  {
    time: "2026-10-27T14:00:00Z",
    open: "190.45",
    high: "190.55",
    low: "190.40",
    close: "190.50",
    volume: 1_000,
    source: "SIMULATED",
  },
];

/**
 * Bougies d'un instrument selon l'unité de temps demandée (?timeframe=…) ; une unité absente
 * répond sans bougie. Les paramètres reçus sont gardés dans `requests`.
 */
export function candleHandlers(
  symbol: string,
  byTimeframe: Partial<Record<Timeframe, CandleResponse[]>>,
  requests: URLSearchParams[] = [],
): Record<string, FakeHandler> {
  return {
    [`GET /api/v1/market/instruments/${symbol}/candles`]: (_init, url) => {
      requests.push(url.searchParams);
      const timeframe = (url.searchParams.get("timeframe") ?? "D1") as Timeframe;
      const candles = byTimeframe[timeframe] ?? [];
      const codes = new Set(candles.map((candle) => candle.source));
      const response: CandlesResponse = {
        symbol,
        timeframe,
        candles,
        sources: [YAHOO_SOURCE, SIMULATED_SOURCE].filter((source) => codes.has(source.code)),
      };
      return jsonResponse(200, response);
    },
  };
}

export function fakeEngineSettings(
  overrides: Partial<EngineSettingsResponse> = {},
): EngineSettingsResponse {
  return {
    mode: "SIMULATED",
    availableModes: ["SIMULATED", "HISTORICAL_REPLAY"],
    replaySpeed: 60,
    replayStartDate: null,
    replayAvailableFrom: "2007-01-03",
    replayAvailableTo: "2026-10-26",
    tickIntervalMs: 1000,
    isSessionScheduleEnforced: true,
    version: 4,
    updatedAt: "2026-10-27T22:00:00Z",
    ...overrides,
  };
}

/**
 * Réglages du moteur (ADM-06) : la lecture rend `settings` ; une modification est passée à
 * `onUpdate`, qui choisit la réponse (par défaut, les réglages modifiés, version suivante).
 */
export function engineSettingsHandlers(
  settings: EngineSettingsResponse = fakeEngineSettings(),
  onUpdate?: (body: EngineSettingsUpdate) => Response,
): Record<string, FakeHandler> {
  let current = settings;
  return {
    "GET /api/v1/market/engine-settings": () => jsonResponse(200, current),
    "PUT /api/v1/market/engine-settings": (init) => {
      const body = sentJson(init) as EngineSettingsUpdate;
      if (onUpdate !== undefined) {
        return onUpdate(body);
      }
      current = {
        ...current,
        mode: body.mode,
        replaySpeed: body.replaySpeed,
        replayStartDate: body.replayStartDate ?? null,
        version: current.version + 1,
      };
      return jsonResponse(200, current);
    },
  };
}

/** Courbe d'indicateur sur les bougies d'Airbus (valeurs choisies pour les tests). */
function indicatorLine(key: string, label: string, values: number[]) {
  return {
    key,
    label,
    points: AIRBUS_DAILY_CANDLES.slice(-values.length).map((candle, index) => ({
      time: candle.time,
      value: values[index] ?? 0,
    })),
  };
}

export const FAKE_INDICATORS: Record<string, IndicatorResponse> = {
  "SMA:20": {
    spec: "SMA:20",
    kind: "SMA",
    pane: "PRICE",
    lines: [indicatorLine("sma", "SMA 20", [180.1, 182.4, 185.0, 186.2])],
  },
  "RSI:14": {
    spec: "RSI:14",
    kind: "RSI",
    pane: "OWN",
    lines: [indicatorLine("rsi", "RSI 14", [55.0, 61.2, 68.4, 72.34])],
  },
  "MACD:12:26:9": {
    spec: "MACD:12:26:9",
    kind: "MACD",
    pane: "OWN",
    lines: [
      indicatorLine("macd", "MACD", [1.2, 1.5]),
      indicatorLine("signal", "Signal 9", [1.0, 1.3]),
      indicatorLine("histogram", "Histogramme", [0.2, -0.1]),
    ],
  },
};

/** Indicateurs d'un instrument : un par écriture demandée (?specs=…), dans l'ordre demandé. */
export function indicatorHandlers(
  symbol: string,
  requests: URLSearchParams[] = [],
): Record<string, FakeHandler> {
  return {
    [`GET /api/v1/market/instruments/${symbol}/indicators`]: (_init, url) => {
      requests.push(url.searchParams);
      const response: IndicatorsResponse = {
        symbol,
        timeframe: (url.searchParams.get("timeframe") ?? "D1") as Timeframe,
        indicators: url.searchParams
          .getAll("specs")
          .flatMap((spec) => (FAKE_INDICATORS[spec] === undefined ? [] : [FAKE_INDICATORS[spec]])),
      };
      return jsonResponse(200, response);
    },
  };
}
