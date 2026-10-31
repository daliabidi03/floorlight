import type { Page } from "@playwright/test";

import { INTERFACE_PLACES, mockGlossary } from "./session";

/**
 * Réponses des routes publiques de la page d'accueil (ADR-015) pour l'interface seule : les mêmes
 * chiffres que les tests de market-engine et de core-api (calculés à la main).
 */
const PRICES = Array.from({ length: 121 }, (_, day) =>
  Number((100 * Math.exp(0.0002 * day + 0.012 * Math.sin(day / 7))).toFixed(4)),
);

export const INTERFACE_PRICE_PATH = {
  model: "GBM",
  referenceSymbol: "KO",
  referenceName: "Coca-Cola",
  drift: 0.06,
  volatility: 0.19,
  stepDays: 1,
  prices: PRICES,
};

export const INTERFACE_RISK_PREVIEW = {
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
};

export const INTERFACE_DEMO_EXECUTION = {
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

export const INTERFACE_PULSE = {
  quotesPerSecond: 9.5,
  quoteDeliveryP95Ms: 78.2,
  apiP95Ms: 41.0,
  services: ["ai-service", "core-api", "gateway", "market-engine", "risk-lab"].map((name) => ({
    name,
    isUp: true,
  })),
  measuredAt: "2026-10-29T20:00:00Z",
  source: "Prometheus",
};

export const INTERFACE_OFFICIAL_SOURCES = [
  {
    code: "US_TREASURY",
    name: "U.S. Department of the Treasury, Daily Treasury Par Yield Curve Rates",
    url: "https://home.treasury.gov/",
    licence: "Domaine public (œuvre du gouvernement fédéral des États-Unis)",
    retrievedAt: "2026-10-29T12:00:00Z",
  },
];

function interfaceItem(symbol: string, name: string, isRestricted: boolean, change: number) {
  return {
    symbol,
    name,
    kind: "INSTRUMENT",
    assetClass: "INDEX",
    marketCode: "BVMT",
    unit: "TND",
    isRestricted,
    provider: isRestricted ? "YAHOO_FINANCE" : null,
    providerName: isRestricted ? "Yahoo Finance" : null,
    lastValue: isRestricted ? null : 100 * (1 + change),
    lastDay: isRestricted ? null : "2026-10-30",
    startValue: isRestricted ? null : 100,
    change: isRestricted ? null : 100 * change,
    changeRatio: isRestricted ? null : change,
    volatility: isRestricted ? null : 0.2,
    relativeVolume: isRestricted ? null : 1.4,
    isShorterThanPeriod: false,
    hasSyntheticHistory: !isRestricted,
    points: isRestricted
      ? []
      : PRICES.slice(0, 60).map((value, index) => ({
          at: new Date(Date.UTC(2026, 9, 30, 8, index * 5)).toISOString(),
          value,
        })),
    sources: [],
  };
}

/** Résumé et classements des marchés d'un visiteur (ADR-022), chiffres simulés de l'interface. */
const INTERFACE_SUMMARY = {
  period: "ONE_DAY",
  measuredAt: "2026-10-30T13:45:00Z",
  indices: [
    interfaceItem("SPX", "S&P 500", true, 0),
    interfaceItem("TUNINDEX", "TUNINDEX", false, 0.01),
  ],
  indicators: [interfaceItem("GC", "Or", true, 0)],
};

const INTERFACE_MOVERS = {
  period: "ONE_DAY",
  assetClass: "EQUITY",
  marketCode: null,
  measured: 2,
  restricted: 10,
  measuredAt: "2026-10-30T13:45:00Z",
  gainers: [interfaceItem("AB", "Amen Bank", false, 0.05)],
  losers: [interfaceItem("AL", "Air Liquide Tunisie", false, -0.03)],
  mostActive: [interfaceItem("AB", "Amen Bank", false, 0.05)],
  mostVolatile: [interfaceItem("AL", "Air Liquide Tunisie", false, -0.03)],
};

/** Toutes les routes de la page d'accueil, servies par l'API simulée. */
export async function mockHome(page: Page): Promise<void> {
  await mockGlossary(page);
  await page.route("**/api/v1/market/public/places", (route) =>
    route.fulfill({ json: INTERFACE_PLACES }),
  );
  await page.route(
    (url) => url.pathname.endsWith("/api/v1/market/public/demo/price-path"),
    (route) => route.fulfill({ json: INTERFACE_PRICE_PATH }),
  );
  await page.route("**/api/v1/public/risk-preview", (route) =>
    route.fulfill({ json: INTERFACE_RISK_PREVIEW }),
  );
  await page.route("**/api/v1/market/public/demo/execution", (route) =>
    route.fulfill({ json: INTERFACE_DEMO_EXECUTION }),
  );
  await page.route("**/api/v1/market/public/pulse", (route) =>
    route.fulfill({ json: INTERFACE_PULSE }),
  );
  await page.route("**/api/v1/market/public/sources", (route) =>
    route.fulfill({ json: INTERFACE_OFFICIAL_SOURCES }),
  );
  await page.route("**/api/v1/market/public/figures", (route) =>
    route.fulfill({
      json: {
        instruments: 1082,
        tradable: 1056,
        byAssetClass: [],
        places: 30,
        officialSources: 20,
      },
    }),
  );
  await page.route("**/api/v1/market/public/overview/summary**", (route) =>
    route.fulfill({ json: INTERFACE_SUMMARY }),
  );
  await page.route("**/api/v1/market/public/overview/movers**", (route) =>
    route.fulfill({ json: INTERFACE_MOVERS }),
  );
  await page.route("**/api/v1/market/public/overview/series/**", (route) =>
    route.fulfill({ json: interfaceItem("TUNINDEX", "TUNINDEX", false, 0.01) }),
  );
  await page.route("**/api/v1/market/public/news**", (route) =>
    route.fulfill({ json: { articles: [], sources: [], lastCollectedAt: null } }),
  );
  await page.route("**/api/v1/platform/info", (route) =>
    route.fulfill({ json: { name: "Floorlight", version: "0.1.0", environment: "test" } }),
  );
}
