import type { Page } from "@playwright/test";

import academyFixture from "../src/test/fixtures/academy.json" with { type: "json" };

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
  positionBlockingThreshold: "0.60",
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

/** Les sources telles que la page « Sources et méthodologie » les cite (ADR-029 D4). */
export const INTERFACE_PUBLIC_SOURCES = [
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

/** La leçon d'exemple d'un visiteur, relevée sur la plateforme (EXT-97). */
const INTERFACE_SAMPLE_LESSON = academyFixture.lessons["la-salle-de-marche"];

/** L'aperçu public de l'Académie : deux parcours, trois leçons publiées (ADR-063, tableau). */
const INTERFACE_ACADEMY = {
  courses: [
    {
      level: "BEGINNER",
      title: "Débutant",
      summary: "Ce qu'est un marché, lire un prix, passer un premier ordre.",
      lessons: [
        {
          slug: "la-salle-de-marche",
          title: "Ce qui se passe sur un marché",
          summary: "Des acheteurs et des vendeurs se rencontrent dans un carnet d'ordres.",
          durationMinutes: 6,
          assetClass: null,
        },
        {
          slug: "fiche-actions",
          title: "Fiche : les actions",
          summary: "Une action est une part d'une entreprise.",
          durationMinutes: 5,
          assetClass: "EQUITY",
        },
      ],
    },
    {
      level: "INTERMEDIATE",
      title: "Intermédiaire",
      summary: "Le risque d'un portefeuille.",
      lessons: [
        {
          slug: "la-volatilite",
          title: "La volatilité",
          summary: "Mesurer l'ampleur des variations.",
          durationMinutes: 7,
          assetClass: null,
        },
      ],
    },
  ],
};

/** Toutes les routes de la page d'accueil, servies par l'API simulée. */
/** Vitrine des stratégies (ADR-022 D6) : une stratégie, sa courbe en base 100. */
const INTERFACE_SHOWCASE = {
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
  ],
  sources: [],
};

const WORLD_BANK = {
  code: "WORLD_BANK_WDI",
  name: "Banque mondiale, World Development Indicators",
  url: "https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG",
  licence: "Licence CC BY 4.0 de la Banque mondiale",
  retrievedAt: "2026-10-30T06:00:00Z",
};

/** Inflation des pays (ADR-022 D7), relevée à la Banque mondiale. */
const INTERFACE_WORLD_INFLATION = {
  countries: [
    { countryCode: "TUN", numericCode: "788", countryName: "Tunisie", year: 2025, percent: 6.1 },
    { countryCode: "FRA", numericCode: "250", countryName: "France", year: 2025, percent: 1.8 },
  ],
  latestYear: 2025,
  retrievedAt: "2026-10-30T06:00:00Z",
  source: WORLD_BANK,
};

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
    route.fulfill({ json: INTERFACE_PUBLIC_SOURCES }),
  );
  await page.route("**/api/v1/market/public/figures", (route) =>
    route.fulfill({
      json: {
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
        ],
        places: 30,
        officialSources: 20,
        catalogueBuiltAt: "2026-10-30T14:33:13Z",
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
  await page.route("**/api/v1/market/public/overview/strategies", (route) =>
    route.fulfill({ json: INTERFACE_SHOWCASE }),
  );
  await page.route("**/api/v1/market/public/world-inflation", (route) =>
    route.fulfill({ json: INTERFACE_WORLD_INFLATION }),
  );
  await page.route("**/api/v1/market/public/economic-calendar**", (route) =>
    route.fulfill({ json: { events: [], sources: [] } }),
  );
  await page.route("**/api/v1/market/public/macro-indicators", (route) =>
    route.fulfill({ json: { indicators: [], sources: [] } }),
  );
  await page.route("**/api/v1/market/public/game-room/figures", (route) =>
    route.fulfill({
      json: {
        levels: 20,
        chapters: 5,
        byNature: [
          { nature: "FICTIVE", label: "Fictif", levels: 9 },
          { nature: "SIMULATED", label: "Simulé", levels: 4 },
          { nature: "REAL", label: "Réel", levels: 7 },
        ],
      },
    }),
  );
  await page.route("**/api/v1/public/academy", (route) =>
    route.fulfill({ json: INTERFACE_ACADEMY }),
  );
  await page.route("**/api/v1/public/academy/sample-lesson", (route) =>
    route.fulfill({ json: INTERFACE_SAMPLE_LESSON }),
  );
  await page.route("**/api/v1/platform/info", (route) =>
    route.fulfill({ json: { name: "Floorlight", version: "0.1.0", environment: "test" } }),
  );
}
