import type { RiskPreviewResponse } from "@/shared/lib/api/generated/core-api";
import type {
  DemoExecutionResponse,
  MarketSummaryResponse,
  MoversResponse,
  NewsResponse,
  PublicSourceResponse,
  OverviewItemResponse,
  PlatformPulseResponse,
  PricePathResponse,
  PublicFiguresResponse,
  PublicGameRoomFiguresResponse,
  StrategyShowcaseResponse,
  WorldInflationResponse,
} from "@/shared/lib/api/generated/market-engine";

import { type FakeHandler, sentJson } from "./fake-api";
import { FAKE_ECONOMIC_CALENDAR, FAKE_MACRO_RESPONSE, fakePublicPlaces } from "./fake-market";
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
    positionBlockingThreshold: "0.60",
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

/** Les sources de la page « Sources » (ADR-029 D4) : deux institutions, un fournisseur, un modèle. */
export const FAKE_PUBLIC_SOURCES: PublicSourceResponse[] = [
  {
    code: "ECB_YIELD_CURVE",
    name: "Banque centrale européenne, courbe AAA de la zone euro",
    kind: "DATASET",
    isOfficial: true,
    provides: "La courbe des taux zéro AAA de la zone euro, de 3 mois à 30 ans.",
    cadence:
      "Chaque jour ouvré à 12:00 (heure d'Europe centrale), pour la veille ; relevée toutes les heures.",
    url: "https://www.ecb.europa.eu/stats/financial_markets_and_interest_rates/euro_area_yield_curves/html/index.en.html",
    licence: "Réutilisation libre avec mention de la source (politique de la BCE)",
    retrievedAt: "2026-10-29T12:00:00Z",
  },
  {
    code: "US_TREASURY",
    name: "U.S. Department of the Treasury, Daily Treasury Par Yield Curve Rates",
    kind: "DATASET",
    isOfficial: true,
    provides: "La courbe des taux des emprunts d'État américains, de 1 mois à 30 ans.",
    cadence: "Chaque jour ouvré, vers 18:00 (heure de New York) ; relevée toutes les heures.",
    url: "https://home.treasury.gov/",
    licence: "Domaine public (œuvre du gouvernement fédéral des États-Unis)",
    retrievedAt: "2026-10-29T12:00:00Z",
  },
  {
    code: "REAL_DELAYED",
    name: "Yahoo Finance et Banque centrale de Tunisie (mode Réel différé)",
    kind: "PROVIDER",
    isOfficial: false,
    provides: "Les cours en séance des actions, indices, devises et matières premières.",
    cadence: "Interrogé par paliers pendant la séance ; retard publié par chaque place.",
    url: null,
    licence: "Yahoo : conditions d'utilisation restrictives ; BCT : usage personnel",
    retrievedAt: null,
  },
  {
    code: "SIMULATED",
    name: "Moteur de marché Floorlight (mode Simulé)",
    kind: "MODEL",
    isOfficial: false,
    provides: "Les prix produits par le moteur de marché.",
    cadence: "Un nouveau prix à chaque battement du moteur, en séance.",
    url: null,
    licence: "Données produites par un modèle mathématique",
    retrievedAt: null,
  },
];

/** Les institutions publiques parmi elles (pied de page d'avant, page « À propos »). */
export const FAKE_OFFICIAL_SOURCES = FAKE_PUBLIC_SOURCES.filter((source) => source.isOfficial);

/** Un instrument ou un taux du résumé des marchés (ADR-022), simulé par défaut. */
export function fakeOverviewItem(
  overrides: Partial<OverviewItemResponse> = {},
): OverviewItemResponse {
  return {
    symbol: "TUNINDEX",
    name: "TUNINDEX",
    kind: "INSTRUMENT",
    assetClass: "INDEX",
    marketCode: "BVMT",
    unit: "TND",
    isRestricted: false,
    provider: null,
    providerName: null,
    lastValue: 9090,
    lastDay: "2026-10-30",
    startValue: 9000,
    change: 90,
    changeRatio: 0.01,
    volatility: 0.004,
    relativeVolume: 1.2,
    isShorterThanPeriod: false,
    hasSyntheticHistory: true,
    logoUrl: null,
    points: [
      { at: "2026-10-30T08:00:00Z", value: 9000 },
      { at: "2026-10-30T10:00:00Z", value: 9050 },
      { at: "2026-10-30T12:00:00Z", value: 9090 },
    ],
    sources: [],
    ...overrides,
  };
}

/** Le même instrument, réservé aux inscrits : nommé, sans aucun chiffre. */
export function restrictedItem(symbol: string, name: string): OverviewItemResponse {
  return fakeOverviewItem({
    symbol,
    name,
    marketCode: "NYSE",
    unit: "USD",
    isRestricted: true,
    provider: "YAHOO_FINANCE",
    providerName: "Yahoo Finance",
    lastValue: null,
    lastDay: null,
    startValue: null,
    change: null,
    changeRatio: null,
    volatility: null,
    relativeVolume: null,
    hasSyntheticHistory: false,
    points: [],
  });
}

const US_TEN_YEAR = fakeOverviewItem({
  symbol: "US10Y",
  name: "Taux à 10 ans des États-Unis",
  kind: "RATE",
  assetClass: null,
  marketCode: null,
  unit: "%",
  lastValue: 4.52,
  startValue: 4.47,
  change: 0.05,
  changeRatio: null,
  hasSyntheticHistory: false,
});

/** Résumé d'un visiteur : le S&P 500 réservé aux inscrits, le TUNINDEX simulé, le taux officiel. */
export function fakeVisitorSummary(): MarketSummaryResponse {
  return {
    period: "ONE_DAY",
    measuredAt: "2026-10-30T13:45:00Z",
    indices: [restrictedItem("SPX", "S&P 500"), fakeOverviewItem()],
    indicators: [restrictedItem("GC", "Or"), US_TEN_YEAR],
  };
}

/** Résumé d'un inscrit : le S&P 500 a ses chiffres, en baisse. */
export function fakeTraderSummary(): MarketSummaryResponse {
  return {
    ...fakeVisitorSummary(),
    indices: [
      fakeOverviewItem({
        symbol: "SPX",
        name: "S&P 500",
        marketCode: "NYSE",
        unit: "USD",
        provider: "YAHOO_FINANCE",
        providerName: "Yahoo Finance",
        lastValue: 5100,
        startValue: 5200,
        change: -100,
        changeRatio: -100 / 5200,
        hasSyntheticHistory: false,
      }),
      fakeOverviewItem(),
    ],
  };
}

/** Classements d'un marché : une hausse, une baisse, une activité et une volatilité mesurées. */
export function fakeMovers(overrides: Partial<MoversResponse> = {}): MoversResponse {
  const gainer = fakeOverviewItem({
    symbol: "AB",
    name: "Amen Bank",
    assetClass: "EQUITY",
    unit: "TND",
    lastValue: 21,
    startValue: 20,
    change: 1,
    changeRatio: 0.05,
    relativeVolume: 2.5,
    volatility: 0.03,
    logoUrl: "/api/v1/market/public/logos/AB",
  });
  const loser = fakeOverviewItem({
    symbol: "AL",
    name: "Air Liquide Tunisie",
    assetClass: "EQUITY",
    unit: "TND",
    lastValue: 27,
    startValue: 30,
    change: -3,
    changeRatio: -0.1,
    relativeVolume: 0.8,
    volatility: 0.06,
  });
  return {
    period: "ONE_DAY",
    assetClass: "EQUITY",
    marketCode: null,
    measured: 2,
    restricted: 885,
    measuredAt: "2026-10-30T13:45:00Z",
    gainers: [gainer],
    losers: [loser],
    mostActive: [gainer, loser],
    mostVolatile: [loser, gainer],
    ...overrides,
  };
}

/** Un marché entièrement coté par des fournisseurs réservés aux inscrits. */
export function fakeRestrictedMovers(): MoversResponse {
  return fakeMovers({
    assetClass: "FOREX",
    measured: 0,
    restricted: 44,
    gainers: [],
    losers: [],
    mostActive: [],
    mostVolatile: [],
  });
}

export const FAKE_FIGURES: PublicFiguresResponse = {
  instruments: 1082,
  tradable: 1056,
  byAssetClass: [
    {
      assetClass: "EQUITY",
      instruments: 956,
      origins: [
        {
          name: "New York Stock Exchange",
          url: "https://www.nyse.com/",
          dataDate: "2026-10-30",
          retrievedAt: "2026-11-05T09:30:00Z",
        },
      ],
    },
    {
      assetClass: "BOND",
      instruments: 31,
      origins: [
        {
          name: "U.S. Department of the Treasury",
          url: "https://home.treasury.gov/",
          dataDate: "2026-11-04",
          retrievedAt: "2026-11-04T13:07:00Z",
        },
      ],
    },
  ],
  places: 30,
  officialSources: 21,
  catalogueBuiltAt: "2026-10-30T14:33:13Z",
};

export const FAKE_PUBLIC_NEWS: NewsResponse = {
  articles: [
    {
      title: "La BCE maintient ses taux directeurs",
      link: "https://www.ecb.europa.eu/press/pr/1",
      publishedAt: "2026-10-30T13:30:00Z",
      publisher: "Banque centrale européenne",
      source: "ECB_PRESS",
      attribution: "Source : Banque centrale européenne",
      language: "fr",
      theme: "CENTRAL_BANKS",
      symbols: ["EURUSD"],
      zones: ["EA"],
    },
  ],
  sources: [],
  lastCollectedAt: "2026-10-30T13:40:00Z",
};

/** Vitrine de deux stratégies sur l'obligation du Trésor 2035 (ADR-022 D6). */
export const FAKE_SHOWCASE: StrategyShowcaseResponse = {
  symbol: "UST-2035",
  instrumentName: "Bon du Trésor américain 2035",
  currency: "USD",
  firstDay: "2021-10-27",
  lastDay: "2026-10-27",
  initialCapital: "100000",
  isSynthetic: false,
  executionParametersVersion: 1,
  computedAt: "2026-10-30T00:10:00Z",
  strategies: [
    {
      templateId: "buy-and-hold",
      name: "Achat-conservation",
      description: "Acheter au début, garder jusqu'à la fin.",
      totalReturn: 0.042,
      annualizedReturn: 0.0083,
      sharpeRatio: 0.21,
      maxDrawdown: 0.183,
      tradeCount: 1,
      points: [
        { at: "2021-10-27T00:00:00Z", value: 100 },
        { at: "2026-10-27T00:00:00Z", value: 104.2 },
      ],
    },
    {
      templateId: "moving-average-crossover",
      name: "Croisement de moyennes mobiles",
      description: "Acheter quand la moyenne courte passe au-dessus de la longue.",
      totalReturn: -0.031,
      annualizedReturn: -0.0063,
      sharpeRatio: -0.12,
      maxDrawdown: 0.094,
      tradeCount: 14,
      points: [
        { at: "2021-10-27T00:00:00Z", value: 100 },
        { at: "2026-10-27T00:00:00Z", value: 96.9 },
      ],
    },
  ],
  sources: [],
};

export const FAKE_WORLD_INFLATION: WorldInflationResponse = {
  countries: [
    { countryCode: "TUN", numericCode: "788", countryName: "Tunisie", year: 2025, percent: 6.1 },
    { countryCode: "FRA", numericCode: "250", countryName: "France", year: 2025, percent: 1.8 },
    { countryCode: "ARG", numericCode: "032", countryName: "Argentine", year: 2025, percent: 41.3 },
  ],
  latestYear: 2025,
  retrievedAt: "2026-10-30T06:00:00Z",
  source: {
    code: "WORLD_BANK_WDI",
    name: "Banque mondiale, World Development Indicators",
    url: "https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG",
    licence: "Licence CC BY 4.0 de la Banque mondiale",
    retrievedAt: "2026-10-30T06:00:00Z",
  },
};

/** Le résumé des marchés, ses classements, ses chiffres et ses titres (ADR-022). */
export function overviewHandlers(
  overrides: Record<string, FakeHandler> = {},
): Record<string, FakeHandler> {
  return {
    "GET /api/v1/market/public/figures": () => jsonResponse(200, FAKE_FIGURES),
    "GET /api/v1/market/public/overview/summary": () => jsonResponse(200, fakeVisitorSummary()),
    "GET /api/v1/market/overview/summary": () => jsonResponse(200, fakeTraderSummary()),
    "GET /api/v1/market/public/overview/movers": (_init, url) =>
      jsonResponse(
        200,
        url.searchParams.get("assetClass") === "FOREX" ? fakeRestrictedMovers() : fakeMovers(),
      ),
    "GET /api/v1/market/overview/movers": () => jsonResponse(200, fakeMovers({ restricted: 0 })),
    "GET /api/v1/market/public/overview/series/TUNINDEX": () =>
      jsonResponse(200, fakeOverviewItem()),
    "GET /api/v1/market/public/overview/series/US10Y": () => jsonResponse(200, US_TEN_YEAR),
    "GET /api/v1/market/overview/series/SPX": () =>
      jsonResponse(200, fakeTraderSummary().indices[0]),
    "GET /api/v1/market/public/news": () => jsonResponse(200, FAKE_PUBLIC_NEWS),
    "GET /api/v1/market/public/overview/strategies": () => jsonResponse(200, FAKE_SHOWCASE),
    "GET /api/v1/market/overview/strategies": () =>
      jsonResponse(200, { ...FAKE_SHOWCASE, symbol: "KO", instrumentName: "Coca-Cola" }),
    "GET /api/v1/market/public/world-inflation": () => jsonResponse(200, FAKE_WORLD_INFLATION),
    "GET /api/v1/market/public/economic-calendar": () => jsonResponse(200, FAKE_ECONOMIC_CALENDAR),
    "GET /api/v1/market/public/macro-indicators": () => jsonResponse(200, FAKE_MACRO_RESPONSE),
    ...overrides,
  };
}

/** Les niveaux de la Salle des jeux comptés pour l'accueil (ADR-063 D4). */
export const FAKE_GAME_ROOM_FIGURES: PublicGameRoomFiguresResponse = {
  levels: 20,
  chapters: 5,
  byNature: [
    { nature: "FICTIVE", label: "Fictif", levels: 9 },
    { nature: "SIMULATED", label: "Simulé", levels: 4 },
    { nature: "REAL", label: "Réel", levels: 7 },
  ],
};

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
    "GET /api/v1/market/public/sources": () => jsonResponse(200, FAKE_PUBLIC_SOURCES),
    "GET /api/v1/market/public/game-room/figures": () => jsonResponse(200, FAKE_GAME_ROOM_FIGURES),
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
