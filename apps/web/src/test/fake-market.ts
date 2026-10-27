import type { QuoteResponse } from "@/shared/lib/api/generated/core-api";
import type {
  InstrumentDetail,
  InstrumentSummary,
  MarketResponse,
  MarketStatusResponse,
} from "@/shared/lib/api/generated/market-engine";

import type { FakeHandler } from "./fake-api";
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
