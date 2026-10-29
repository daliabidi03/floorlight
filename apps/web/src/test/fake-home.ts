import type { RiskPreviewResponse } from "@/shared/lib/api/generated/core-api";
import type {
  DemoExecutionResponse,
  OfficialSourceResponse,
  PlatformPulseResponse,
  PricePathResponse,
} from "@/shared/lib/api/generated/market-engine";

import { type FakeHandler, sentJson } from "./fake-api";
import { fakePublicPlaces } from "./fake-market";
import { jsonResponse } from "./render";

/** Trajectoire de 5 jours, en base 100, avec les paramètres du modèle de Coca-Cola. */
export function fakePricePath(overrides: Partial<PricePathResponse> = {}): PricePathResponse {
  return {
    model: "GBM",
    referenceSymbol: "KO",
    referenceName: "Coca-Cola",
    drift: 0.06,
    volatility: 0.19,
    stepDays: 1,
    prices: [100, 100.1673, 100.0257, 100.8121, 100.9556],
    ...overrides,
  };
}

/** Feu de risque de 100 actions à 100 USD (F-RSK-13) : vert, score 15. */
export function fakeRiskPreview(overrides: Partial<RiskPreviewResponse> = {}): RiskPreviewResponse {
  return {
    capital: "100000",
    currency: "USD",
    positionValue: "10000.00",
    positionWeight: "0.100000",
    dailyVolatility: "0.011968875",
    valueAtRisk: "196.87",
    varRatio: "0.001969",
    score: 15,
    light: "GREEN",
    reasons: ["Action de démonstration : 10,0 % du portefeuille (avertissement au-delà de 40 %)."],
    ...overrides,
  };
}

/** Achat de 100 actions à 100 USD (calculé à la main dans test_public_demo_integration.py). */
export function fakeDemoExecution(): DemoExecutionResponse {
  return {
    side: "BUY",
    status: "FILLED",
    requestedQuantity: "100",
    filledQuantity: "100",
    lastPrice: "100",
    bid: "99.975",
    ask: "100.025",
    executedPrice: "100.03",
    notional: "10003.00000000",
    spreadCost: "2.50000000",
    impactCost: "0.50000000",
    commission: "10.00300000",
    totalCost: "10013.00300000",
    spreadBps: "5.0000",
    commissionBps: "10.0000",
    parametersVersion: 1,
    modelVersion: "1.0.0",
    portfolio: {
      cashBefore: "100000.00",
      cashAfter: "89987.00",
      quantity: "100",
      costBasis: "10013.00",
      positionValue: "10000.00",
      unrealizedPnl: "-13.00",
    },
  };
}

export function fakePulse(overrides: Partial<PlatformPulseResponse> = {}): PlatformPulseResponse {
  return {
    quotesPerSecond: 9.5,
    quoteDeliveryP95Ms: 78.2,
    apiP95Ms: null,
    services: [
      { name: "core-api", isUp: true },
      { name: "gateway", isUp: true },
      { name: "risk-lab", isUp: false },
    ],
    measuredAt: "2026-10-29T20:02:10Z",
    source: "Prometheus",
    ...overrides,
  };
}

export const FAKE_OFFICIAL_SOURCES: OfficialSourceResponse[] = [
  {
    code: "ECB_YIELD_CURVE",
    name: "Banque centrale européenne, courbe AAA de la zone euro",
    url: "https://www.ecb.europa.eu/stats/financial_markets_and_interest_rates/euro_area_yield_curves/html/index.en.html",
    licence: "Réutilisation libre avec mention de la source (politique de la BCE)",
    retrievedAt: "2026-10-29T12:00:00Z",
  },
  {
    code: "US_TREASURY",
    name: "U.S. Department of the Treasury, Daily Treasury Par Yield Curve Rates",
    url: "https://home.treasury.gov/",
    licence: "Domaine public (œuvre du gouvernement fédéral des États-Unis)",
    retrievedAt: "2026-10-29T12:00:00Z",
  },
];

/** Les routes publiques de la page d'accueil (ADR-015), chacune remplaçable par le test. */
export function homeHandlers(
  overrides: Record<string, FakeHandler> = {},
): Record<string, FakeHandler> {
  return {
    "GET /api/v1/market/public/places": () => jsonResponse(200, fakePublicPlaces()),
    "GET /api/v1/market/public/demo/price-path": () => jsonResponse(200, fakePricePath()),
    "POST /api/v1/public/risk-preview": () => jsonResponse(200, fakeRiskPreview()),
    "POST /api/v1/market/public/demo/execution": () => jsonResponse(200, fakeDemoExecution()),
    "GET /api/v1/market/public/pulse": () => jsonResponse(200, fakePulse()),
    "GET /api/v1/market/public/sources": () => jsonResponse(200, FAKE_OFFICIAL_SOURCES),
    "GET /api/v1/platform/info": () =>
      jsonResponse(200, { name: "Floorlight", version: "0.1.0", environment: "test" }),
    ...overrides,
  };
}

/** Les corps envoyés à une route, dans l'ordre des appels. */
export function bodiesSentTo(
  fetchSpy: { mock: { calls: [string, RequestInit?][] } },
  method: string,
  path: string,
): unknown[] {
  return fetchSpy.mock.calls
    .filter(
      ([input, init]) =>
        (init?.method ?? "GET") === method && new URL(input, "http://localhost").pathname === path,
    )
    .map(([, init]) => sentJson(init));
}
