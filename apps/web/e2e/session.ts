import { expect, type Locator, type Page, test } from "@playwright/test";

import type {
  CandlesResponse,
  FundamentalsResponse,
  InstrumentDetail,
  InstrumentSummary,
  MarketResponse,
} from "../src/shared/lib/api/generated/market-engine";

import glossary from "../src/test/fixtures/glossary.json" with { type: "json" };
import { mockAcademy } from "./interface-academy";
import { mockAi } from "./interface-ai";
import { mockAdvancedStrategies } from "./interface-advanced-strategies";
import { mockArena } from "./interface-arena";
import { INTERFACE_COMMAND_CENTER } from "./interface-command-center";
import { mockGameRoom } from "./interface-game-room";
import { mockScenarios } from "./interface-scenarios";
import { mockPortfolios } from "./interface-portfolios";
import { mockTrading } from "./interface-trading";

/** Plateforme réelle (task up) si E2E_BASE_URL est défini ; sinon interface seule, API simulée. */
/**
 * Parcours réels connectés avec le compte administrateur de démonstration. Ils partagent le quota
 * de requêtes de ce compte (20 par seconde, rafale de 80, ADR-005 §6) : ils passent un par un, dans
 * le projet « chromium-admin » (playwright.config.ts), sans jamais relever le quota.
 */
export const ADMIN_ACCOUNT = { tag: "@admin" };

export const isAgainstRunningStack = process.env.E2E_BASE_URL !== undefined;

/**
 * Raison de réserver un test à l'interface seule : il vérifie la structure de l'interface (clavier,
 * affichage, barre latérale), identique avec l'API simulée. Sur la plateforme réelle, chacun de ces
 * tests demanderait une vraie connexion, au-delà du quota de connexions par adresse IP (ADR-005 §6).
 * Ils tournent à chaque exécution de la CI ; les parcours réels sont dans identity.spec.ts.
 */
export const INTERFACE_STRUCTURE_ONLY =
  "Structure de l'interface, vérifiée avec l'API simulée (CI) ; parcours réels dans identity.spec.ts.";

/** Mot de passe des comptes de démonstration (task seed), lu dans .env par « task test:e2e:stack ». */
export const DEMO_PASSWORD = process.env.DEMO_ACCOUNTS_PASSWORD ?? "";

const ADMIN_PERMISSIONS = [
  "market:read",
  "order:place",
  "portfolio:manage",
  "strategy:run",
  "ai:use",
  "academy:learn",
  "arena:compete",
  "stress_test:run",
  "actuarial:use",
  "learning_content:manage",
  "competition:manage",
  "market_scenario:manage",
  "learner_progress:read",
  "user:read",
  "user:manage",
  "audit:read",
  "audit:verify",
  "market_data:manage",
  "simulation_settings:manage",
  "ai_model:manage",
  "ai_data:manage",
  "stress_scenario:manage",
  "results:read",
  "statistics:read",
  "supervision:read",
  "game_room:manage",
  "game_room:play",
];

/** Le compte administrateur de l'interface seule (API simulée). */
const INTERFACE_ADMIN_ACCOUNT = {
  id: "11111111-2222-3333-4444-555555555555",
  email: "admin@floorlight.test",
  displayName: "Admin (démo)",
  accountType: "COLLABORATOR",
  status: "ACTIVE",
  roles: ["ADMIN"],
  permissions: ADMIN_PERMISSIONS,
  isTotpEnabled: false,
  isLocked: false,
  isDemo: false,
  isExampleAccount: false,
  lockedUntil: null,
  failedLoginCount: 0,
  createdAt: "2026-10-27T08:00:00Z",
  lastLoginAt: "2026-10-27T09:00:00Z",
};

/** Liste de suivi de l'interface seule (EXT-42) : Coca-Cola suivi. */
const INTERFACE_WATCHLIST = {
  items: [
    {
      symbol: "KO",
      name: "Coca-Cola",
      assetClass: "EQUITY",
      currency: "USD",
      addedAt: "2026-10-27T08:00:00Z",
    },
  ],
  limit: 50,
};

/**
 * Session simulée d'un administrateur : renouvellement du jeton, profil, préférences. Les
 * préférences enregistrées sont relues ensuite, comme le ferait le serveur.
 */
async function mockAdminSession(page: Page): Promise<void> {
  // Nouveau compte : thème pas encore choisi, celui du système s'applique
  let savedPreferences: { theme: string | null; referenceCurrency: string; timezone: string } = {
    theme: null,
    referenceCurrency: "USD",
    timezone: "Africa/Tunis",
  };
  // Ce navigateur a déjà ouvert une session : l'interface demande donc à la renouveler
  await page.addInitScript(() => {
    localStorage.setItem("floorlight.session", "1");
  });
  await page.route("**/api/v1/auth/refresh", (route) =>
    route.fulfill({
      json: { accessToken: "jeton-e2e", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    }),
  );
  await page.route("**/api/v1/me", (route) => route.fulfill({ json: INTERFACE_ADMIN_ACCOUNT }));
  await mockMarketData(page);
  await mockPortfolios(page);
  await mockTrading(page);
  await mockAcademy(page);
  await mockAdvancedStrategies(page);
  await mockScenarios(page);
  await mockArena(page);
  await mockGameRoom(page);
  // Mon profil (EXT-102) : les initiales (aucune photo), la galerie, la session de ce navigateur
  await page.route("**/api/v1/me/avatar", (route) => route.fulfill({ status: 204 }));
  await page.route("**/api/v1/me/avatar/gallery", (route) =>
    route.fulfill({ json: { keys: ["fox", "owl", "lion", "panda", "turtle", "eagle"] } }),
  );
  await page.route("**/api/v1/me/sessions", (route) =>
    route.fulfill({
      json: [
        {
          id: "aaaaaaaa-1111-1111-1111-000000000001",
          deviceLabel: "Chrome sur macOS",
          startedAt: "2026-11-13T08:00:00Z",
          lastActiveAt: "2026-11-13T09:00:00Z",
          isCurrent: true,
        },
      ],
    }),
  );
  // Liste de suivi de l'interface seule (EXT-42) : Coca-Cola suivi ; les changements sont
  // acceptés et renvoient la liste, comme le serveur
  await page.route(/\/api\/v1\/me\/watchlist/, (route) =>
    route.fulfill({ json: INTERFACE_WATCHLIST }),
  );
  await mockAi(page);
  // WebSocket simulé : la connexion s'ouvre sans serveur STOMP, donc sans cotation en direct
  // (les parcours réels, eux, utilisent le vrai WebSocket : realtime.spec.ts).
  await page.routeWebSocket("**/ws", () => undefined);
  await page.route("**/api/v1/me/preferences", async (route) => {
    if (route.request().method() === "PUT") {
      savedPreferences = route.request().postDataJSON() as typeof savedPreferences;
    }
    await route.fulfill({ json: savedPreferences });
  });
  // L'ouverture en une lecture (ADR-094) : les mêmes réponses que les lectures séparées ci-dessus
  // Le Command Center, ouvert par défaut sur le tableau de bord (EXT-243, B.7)
  await page.route("**/api/v1/dashboard/command-center**", (route) =>
    route.fulfill({ json: INTERFACE_COMMAND_CENTER }),
  );
  await page.route("**/api/v1/me/startup", (route) =>
    route.fulfill({
      json: {
        profile: INTERFACE_ADMIN_ACCOUNT,
        preferences: savedPreferences,
        avatar: null,
        watchlist: INTERFACE_WATCHLIST,
      },
    }),
  );
}

/** Extrait du catalogue du moteur de marché, pour l'interface seule (API simulée). */
const INTERFACE_NYSE: MarketResponse = {
  code: "NYSE",
  name: "New York Stock Exchange",
  timezone: "America/New_York",
  sessionState: "OPEN",
  nextChangeAt: "2099-01-01T00:00:00Z",
  nextSessionState: "CLOSED",
  sessions: [{ opens: "MON 09:30", closes: "MON 16:00", preOpenMinutes: 180 }],
  upcomingCalendarDays: [],
  calendarSource: null,
  calendarUntil: null,
  scheduleNote: null,
  city: "New York",
  latitude: 40.7519,
  longitude: -73.982,
  // Sans indice de référence : l'interface seule ne simule pas sa cotation
  referenceSymbol: null,
};
export const INTERFACE_MARKETS: MarketResponse[] = [INTERFACE_NYSE];
const INTERFACE_KO: InstrumentSummary = {
  symbol: "KO",
  name: "Coca-Cola",
  assetClass: "EQUITY",
  marketCode: "NYSE",
  currency: "USD",
  tickSize: "0.01",
  lotSize: "1",
  isTradable: true,
  quoteProvider: "YAHOO_FINANCE",
  quoteDelayMinutes: null,
  sector: "CONSUMER_STAPLES",
  sectorLabel: "Consommation de base",
  isFeatured: true,
};
const INTERFACE_INSTRUMENTS: InstrumentSummary[] = [INTERFACE_KO];

/** Une page du catalogue (ADR-016 D9) : tout le catalogue de l'interface, et ses comptes. */
const INTERFACE_INSTRUMENT_PAGE = {
  items: INTERFACE_INSTRUMENTS,
  page: 0,
  size: 100,
  totalCount: INTERFACE_INSTRUMENTS.length,
  facets: {
    assetClasses: [{ value: "EQUITY", count: 1 }],
    markets: [{ value: "NYSE", count: 1 }],
    sectors: [{ value: "CONSUMER_STAPLES", count: 1 }],
    currencies: [{ value: "USD", count: 1 }],
  },
};

const INTERFACE_COCA_COLA: InstrumentDetail = {
  ...INTERFACE_KO,
  description: "Action : une part du capital de l'entreprise, cotée en bourse.",
  market: INTERFACE_NYSE,
  equity: {
    sector: "CONSUMER_STAPLES",
    sectorLabel: "Consommation de base",
    sectorSource: "GICS : Consumer Staples",
    activity: null,
    isin: "US1912161007",
    lei: null,
    indexLists: [
      {
        code: "SPX",
        name: "S&P 500",
        sourceUrl: "https://en.wikipedia.org/wiki/List_of_S%26P_500_companies",
      },
    ],
  },
  bond: null,
  currencyPair: null,
  commodity: null,
  referencePrice: { value: "91.18", asOf: "2026-10-26", source: "Clôture de l'interface seule" },
  officialLinks: [
    {
      kind: "MARKET",
      label: "New York Stock Exchange",
      url: "https://www.nyse.com/",
      outcome: "REACHABLE",
      checkedAt: "2026-10-29T19:11:40Z",
    },
  ],
  linkNote: null,
  history: {
    sourceCode: "YAHOO_FINANCE",
    sourceName: "Yahoo Finance",
    sourceUrl: "https://finance.yahoo.com",
    isSynthetic: false,
    firstDay: "2021-10-27",
    lastDay: "2026-10-26",
    sessions: 1258,
    updatedAt: "2026-10-27T23:10:00Z",
    officialPage: null,
  },
};

/** Trois journées synthétiques de Coca-Cola, pour le graphique de la fiche actif. */
const INTERFACE_CANDLES: CandlesResponse = {
  symbol: "KO",
  timeframe: "D1",
  candles: (
    [
      ["2026-10-22", "90.10", "91.20", "89.80", "91.00"],
      ["2026-10-23", "91.00", "91.60", "90.40", "90.70"],
      ["2026-10-26", "90.70", "91.40", "90.50", "91.18"],
    ] as const
  ).map(([day, open, high, low, close]) => ({
    time: `${day}T00:00:00Z`,
    open,
    high,
    low,
    close,
    volume: 15_000_000,
    source: "SYNTHETIC",
  })),
  sources: [
    {
      code: "SYNTHETIC",
      name: "Historique synthétique Floorlight",
      url: null,
      licence: "Généré avec une graine fixe, calibré sur la volatilité réelle",
      retrievedAt: null,
    },
  ],
};

/** Dernier jour d'une période « 2026-09 » ou « 2026-Q2 », comme le renvoie l'API. */
function periodEnd(period: string): string {
  const quarter = /^(\d{4})-Q([1-4])$/.exec(period);
  const [year, month] =
    quarter === null ? period.split("-").map(Number) : [Number(quarter[1]), Number(quarter[2]) * 3];
  return new Date(Date.UTC(year ?? 0, month ?? 0, 0)).toISOString().slice(0, 10);
}

/** Deux zones de l'instantané macroéconomique du 28/10/2026 (migration 0006 du moteur). */
const INTERFACE_MACRO = {
  indicators: [
    ["US", "USD", "POLICY_RATE", "2026-09", 3.875, "2026-08", 3.625, "BIS_STATISTICS"],
    ["US", "USD", "INFLATION", "2026-08", 3.396548, "2026-07", 3.364825, "BIS_STATISTICS"],
    ["US", "USD", "UNEMPLOYMENT", "2026-09", 4.2, "2026-08", 4.1, "OECD_DATA"],
    ["US", "USD", "GDP_GROWTH", "2026-Q2", 2.191575, "2026-Q1", 2.639173, "OECD_DATA"],
    ["EA", "EUR", "POLICY_RATE", "2026-09", 2.5, "2026-08", 2.25, "BIS_STATISTICS"],
    ["EA", "EUR", "INFLATION", "2026-08", 3.248577, "2026-07", 2.942874, "BIS_STATISTICS"],
    ["EA", "EUR", "UNEMPLOYMENT", "2026-08", 6.5, "2026-07", 6.5, "ECB_DATA"],
    ["EA", "EUR", "GDP_GROWTH", "2026-Q1", 0.488933, "2025-Q4", 1.065884, "ECB_DATA"],
  ].map(([zone, currency, kind, period, percent, previousPeriod, previousPercent, source]) => ({
    zone,
    currency,
    kind,
    frequency: String(period).includes("-Q") ? "Q" : "M",
    // Publiés en % ; l'API donne des taux décimaux arrondis à 8 décimales
    latest: { period, periodEnd: periodEnd(String(period)), value: Number(percent) / 100 },
    previous: {
      period: previousPeriod,
      periodEnd: periodEnd(String(previousPeriod)),
      value: Number(previousPercent) / 100,
    },
    change: Math.round((Number(percent) - Number(previousPercent)) * 1e6) / 1e8,
    source,
  })),
  sources: [
    {
      code: "BIS_STATISTICS",
      name: "Banque des règlements internationaux (BRI), taux directeurs et prix à la consommation",
      url: "https://data.bis.org",
      licence: "Réutilisation libre en citant la BRI comme source",
      retrievedAt: "2026-10-28T01:00:00Z",
    },
  ],
};

/** Fiche fondamentale de Coca-Cola : comptes 2025 (migration 0007), cours simulé de 70 USD. */
const INTERFACE_KO_FUNDAMENTALS: FundamentalsResponse = {
  symbol: "KO",
  assetClass: "EQUITY",
  equity: {
    fiscalYear: 2025,
    figures: (
      [
        ["REVENUE", "47941000000", "47061000000", "0.0187"],
        ["DILUTED_EPS", "3.04", "2.46", "0.2358"],
        ["DIVIDEND_PER_SHARE", "2.04", "1.94", "0.0515"],
      ] as const
    ).map(([metric, value, previousValue, growth]) => ({
      metric,
      value,
      currency: "USD",
      periodEnd: "2025-12-31",
      previousValue,
      growth,
      dividendBasis: metric === "DIVIDEND_PER_SHARE" ? "PAID" : null,
      concepts: "us-gaap:Revenues",
      source: "SEC_EDGAR",
      filingUrl: "https://www.sec.gov/Archives/edgar/data/21344/000162828026010047/",
    })),
    price: { value: "70.00", currency: "USD", source: "SIMULATED", at: "2026-10-27T14:00:00Z" },
    conversion: null,
    ratios: {
      priceEarnings: "23.0263",
      dividendYield: "0.0291",
      netDebt: "35222000000",
      gearing: "1.0949",
      bankLeverage: null,
    },
    ratiosStatus: "COMPUTED",
    isNewerReportExpected: false,
  },
  currencyPair: null,
  bond: null,
  commodity: null,
  sources: [],
  accountsUnavailableReason: null,
};

/** Un titre réel du 27/10/2026 (flux Yahoo Finance de Coca-Cola). */
const INTERFACE_NEWS = {
  articles: [
    {
      title: "Coca-Cola CEO: 'We have the momentum' amid North America dip",
      link: "https://finance.yahoo.com/video/coca-cola-ceo-we-have-the-momentum",
      publishedAt: "2026-10-27T21:04:54Z",
      publisher: "Yahoo Finance",
      source: "YAHOO_FINANCE_RSS",
      language: "en",
      symbols: ["KO"],
      zones: [],
    },
  ],
  sources: [],
  lastCollectedAt: "2026-10-28T03:00:00Z",
};

/** Réglages du moteur et paramètres de deux modèles (ADM-06), pour la page des paramètres. */
const INTERFACE_ENGINE_SETTINGS = {
  mode: "SIMULATED",
  availableModes: ["SIMULATED", "HISTORICAL_REPLAY", "REAL_DELAYED"],
  replaySpeed: 60,
  defaultMode: "REAL_DELAYED",
  defaultReplaySpeed: 60,
  minReplaySpeed: 1,
  maxReplaySpeed: 1000,
  replayStartDate: null,
  replayAvailableFrom: "2007-01-03",
  replayAvailableTo: "2026-10-26",
  tickIntervalMs: 1000,
  isSessionScheduleEnforced: true,
  version: 4,
  updatedAt: "2026-10-27T22:00:00Z",
};
const INTERFACE_MODEL_PARAMETERS = {
  instruments: [
    {
      symbol: "KO",
      name: "Coca-Cola",
      assetClass: "EQUITY",
      currency: "USD",
      model: "MERTON",
      parameters: [
        { name: "drift", value: 0.06 },
        { name: "volatility", value: 0.19 },
        { name: "jumpIntensity", value: 0.5 },
        { name: "jumpMean", value: -0.04 },
        { name: "jumpVolatility", value: 0.06 },
      ],
      defaults: [
        { name: "drift", value: 0.06 },
        { name: "volatility", value: 0.19 },
        { name: "jumpIntensity", value: 0.5 },
        { name: "jumpMean", value: -0.04 },
        { name: "jumpVolatility", value: 0.06 },
      ],
      version: 1,
      updatedAt: "2026-10-27T22:00:00Z",
    },
    {
      symbol: "UST-2028",
      name: "Trésor US 3,75 % 2028",
      assetClass: "BOND",
      currency: "USD",
      model: "YIELD_CURVE",
      parameters: [],
      defaults: [],
      version: 1,
      updatedAt: "2026-10-27T22:00:00Z",
    },
  ],
  curves: [
    {
      currency: "USD",
      parameters: [
        { name: "meanReversion", value: 0.5 },
        { name: "levelVolatility", value: 0.008 },
        { name: "slopeVolatility", value: 0.01 },
        { name: "curvatureVolatility", value: 0.015 },
      ],
      defaults: [
        { name: "meanReversion", value: 0.5 },
        { name: "levelVolatility", value: 0.008 },
        { name: "slopeVolatility", value: 0.01 },
        { name: "curvatureVolatility", value: 0.015 },
      ],
      version: 1,
      updatedAt: "2026-10-27T22:00:00Z",
    },
  ],
  limits: [
    { name: "drift", minimum: -0.5, maximum: 0.5 },
    { name: "volatility", minimum: 0.01, maximum: 2 },
  ],
};

/** Deux flux d'actualités, dont un en erreur, pour la page des données de marché. */
const INTERFACE_NEWS_FEEDS = {
  feeds: [
    {
      code: "ECB_PRESS",
      source: "ECB_RSS",
      publisher: "Banque centrale européenne",
      url: "https://www.ecb.europa.eu/rss/press.html",
      language: "en",
      symbols: [],
      zones: ["EA"],
      isActive: true,
      lastFetchedAt: "2026-10-28T03:00:00Z",
      lastError: null,
      articleCount: 15,
      version: 1,
      updatedAt: "2026-10-27T22:00:00Z",
    },
    {
      code: "YAHOO_KO",
      source: "YAHOO_FINANCE_RSS",
      publisher: "Yahoo Finance",
      url: "https://feeds.finance.yahoo.com/rss/2.0/headline?s=KO&region=US&lang=en-US",
      language: "en",
      symbols: ["KO"],
      zones: [],
      isActive: true,
      lastFetchedAt: "2026-10-28T03:00:00Z",
      lastError:
        "Client error '404 Not Found' for url 'https://feeds.finance.yahoo.com/rss/2.0/headline?s=KO&region=US&lang=en-US'",
      articleCount: 0,
      version: 1,
      updatedAt: "2026-10-27T22:00:00Z",
    },
  ],
  sources: [
    { code: "ECB_RSS", name: "Banque centrale européenne, communiqués de presse (flux RSS)" },
  ],
};

/** Deux instruments gérés (une action, une obligation) : une page de la liste triée par le serveur. */
const INTERFACE_MANAGED_INSTRUMENTS = {
  items: [
    {
      symbol: "KO",
      name: "Coca-Cola",
      assetClass: "EQUITY",
      marketCode: "NYSE",
      currency: "USD",
      tickSize: "0.01",
      lotSize: "1",
      description: "Action : une part du capital de l'entreprise, cotée en bourse.",
      historySymbol: "KO",
      terms: { sector: "CONSUMER_STAPLES" },
      referencePrice: "91.18",
      isActive: true,
      version: 1,
      updatedAt: "2026-10-27T22:00:00Z",
    },
    {
      symbol: "UST-2055",
      name: "Trésor US 4,75 % 2055",
      assetClass: "BOND",
      marketCode: "BONDS_US",
      currency: "USD",
      tickSize: "0.001",
      lotSize: "1",
      description: "Obligation d'État.",
      historySymbol: null,
      terms: {
        issuer: "Trésor des États-Unis",
        couponRate: "0.0475",
        maturityDate: "2055-05-15",
        couponFrequency: 2,
      },
      referencePrice: "92.331",
      isActive: true,
      version: 1,
      updatedAt: "2026-10-27T22:00:00Z",
    },
  ],
  page: 0,
  size: 50,
  totalCount: 2,
};

/** Les places de chaque classe : les choix des filtres. */
const INTERFACE_INSTRUMENT_CHOICES = {
  markets: [
    {
      assetClass: "EQUITY",
      markets: [{ code: "NYSE", name: "New York Stock Exchange" }],
    },
    {
      assetClass: "BOND",
      markets: [{ code: "BONDS_US", name: "Bons du Trésor américain (de gré à gré)" }],
    },
    { assetClass: "COMMODITY", markets: [] },
    { assetClass: "FOREX", markets: [] },
  ],
};

/** Glossaire central (bulles « C'est quoi ? »), tel qu'exporté de core-api, pour l'interface seule. */
/** Places de la carte pour l'interface seule (API simulée) : New York et Paris ouvertes, Tokyo fermée. */
export const INTERFACE_PLACES = {
  places: [
    {
      code: "NYSE",
      name: "New York Stock Exchange",
      city: "New York",
      latitude: 40.7519,
      longitude: -73.982,
      timezone: "America/New_York",
      sessionState: "OPEN",
      nextChangeAt: "2099-01-01T21:00:00Z",
      nextSessionState: "CLOSED",
      referenceSymbol: "SPX",
      referenceName: "S&P 500",
      instruments: [{ assetClass: "EQUITY", instruments: 40 }],
      officialOrigin: {
        name: "New York Stock Exchange",
        url: "https://www.nyse.com/",
        dataDate: "2026-10-28",
        retrievedAt: "2026-11-05T09:30:00Z",
      },
    },
    {
      code: "EURONEXT_PARIS",
      name: "Euronext Paris",
      city: "Paris",
      latitude: 48.8686,
      longitude: 2.3314,
      timezone: "Europe/Paris",
      sessionState: "OPEN",
      nextChangeAt: "2099-01-01T16:30:00Z",
      nextSessionState: "CLOSED",
      referenceSymbol: "MC",
      referenceName: "LVMH",
      instruments: [{ assetClass: "EQUITY", instruments: 40 }],
      officialOrigin: {
        name: "New York Stock Exchange",
        url: "https://www.nyse.com/",
        dataDate: "2026-10-28",
        retrievedAt: "2026-11-05T09:30:00Z",
      },
    },
    {
      code: "TSE",
      name: "Bourse de Tokyo",
      city: "Tokyo",
      latitude: 35.687,
      longitude: 139.7495,
      timezone: "Asia/Tokyo",
      sessionState: "CLOSED",
      nextChangeAt: "2099-01-01T23:00:00Z",
      nextSessionState: "PRE_OPEN",
      referenceSymbol: "7203",
      referenceName: "Toyota Motor",
      instruments: [{ assetClass: "EQUITY", instruments: 40 }],
      officialOrigin: {
        name: "New York Stock Exchange",
        url: "https://www.nyse.com/",
        dataDate: "2026-10-28",
        retrievedAt: "2026-11-05T09:30:00Z",
      },
    },
    {
      code: "FOREX",
      name: "Marché des changes (Forex, de gré à gré)",
      city: null,
      latitude: null,
      longitude: null,
      timezone: "America/New_York",
      sessionState: "OPEN",
      nextChangeAt: "2099-01-02T22:00:00Z",
      nextSessionState: "CLOSED",
      referenceSymbol: "EURUSD",
      referenceName: "Euro / Dollar américain",
      instruments: [{ assetClass: "EQUITY", instruments: 40 }],
      officialOrigin: {
        name: "New York Stock Exchange",
        url: "https://www.nyse.com/",
        dataDate: "2026-10-28",
        retrievedAt: "2026-11-05T09:30:00Z",
      },
    },
  ],
  locationSource: {
    code: "NATURAL_EARTH",
    name: "Natural Earth, Populated Places 1:10m v5.1.2 (coordonnées des villes des places)",
    url: "https://www.naturalearthdata.com/",
    licence: "Domaine public",
    retrievedAt: null,
  },
};

export async function mockGlossary(page: Page): Promise<void> {
  await page.route("**/api/v1/glossary", (route) => route.fulfill({ json: glossary }));
}

async function mockMarketData(page: Page): Promise<void> {
  // « La planète des marchés » (EXT-11) : route publique, sans prix
  await page.route("**/api/v1/market/public/places", (route) =>
    route.fulfill({ json: INTERFACE_PLACES }),
  );
  await mockGlossary(page);
  // Liste filtrée, triée et paginée par le serveur (ADR-022 D11) : l'adresse porte ses paramètres
  await page.route(
    (url) => url.pathname.endsWith("/api/v1/market/admin/instruments"),
    (route) => route.fulfill({ json: INTERFACE_MANAGED_INSTRUMENTS }),
  );
  await page.route("**/api/v1/market/admin/instruments/choices", (route) =>
    route.fulfill({ json: INTERFACE_INSTRUMENT_CHOICES }),
  );
  await page.route("**/api/v1/market/news-feeds", (route) =>
    route.fulfill({ json: INTERFACE_NEWS_FEEDS }),
  );
  await page.route("**/api/v1/market/engine-settings", (route) =>
    route.fulfill({ json: INTERFACE_ENGINE_SETTINGS }),
  );
  await page.route("**/api/v1/market/model-parameters", (route) =>
    route.fulfill({ json: INTERFACE_MODEL_PARAMETERS }),
  );
  await page.route(
    (url) => url.pathname.endsWith("/api/v1/market/news"),
    (route) => route.fulfill({ json: INTERFACE_NEWS }),
  );
  await page.route("**/api/v1/market/instruments/KO/fundamentals", (route) =>
    route.fulfill({ json: INTERFACE_KO_FUNDAMENTALS }),
  );
  await page.route("**/api/v1/market/macro-indicators", (route) =>
    route.fulfill({ json: INTERFACE_MACRO }),
  );
  await page.route("**/api/v1/market/markets", (route) =>
    route.fulfill({ json: INTERFACE_MARKETS }),
  );
  await page.route("**/api/v1/market/session-summary", (route) =>
    route.fulfill({
      json: {
        openPlaces: INTERFACE_PLACES.places.filter((place) => place.sessionState === "OPEN").length,
        totalPlaces: INTERFACE_PLACES.places.length,
        tradableNow: 3,
        tradableTotal: 4,
        isScheduleEnforced: true,
      },
    }),
  );
  // Le catalogue entier, ou celui d'origine seul (bandeau des cotations, ?featuredOnly=true)
  await page.route(
    (url) => url.pathname.endsWith("/api/v1/market/instruments"),
    (route) => {
      const isFeaturedOnly =
        new URL(route.request().url()).searchParams.get("featuredOnly") === "true";
      return route.fulfill({
        json: isFeaturedOnly
          ? INTERFACE_INSTRUMENTS.filter((instrument) => instrument.isFeatured)
          : INTERFACE_INSTRUMENTS,
      });
    },
  );
  await page.route(
    (url) => url.pathname.endsWith("/api/v1/market/instruments/page"),
    (route) => route.fulfill({ json: INTERFACE_INSTRUMENT_PAGE }),
  );
  await page.route("**/api/v1/market/instruments/KO", (route) =>
    route.fulfill({ json: INTERFACE_COCA_COLA }),
  );
  await page.route(
    (url) => url.pathname.endsWith("/api/v1/market/instruments/KO/candles"),
    (route) => route.fulfill({ json: INTERFACE_CANDLES }),
  );
}

/**
 * Relève les erreurs et avertissements de la console du navigateur (règle d'or 16 : une tranche
 * n'est terminée que si la console reste propre).
 */
const TOO_MANY_REQUESTS = 429;

/**
 * Les seuls refus attendus : un 429 sur une route d'authentification, que patientStep attend puis
 * recommence (et fait échouer le parcours s'il persiste). Tout autre refus reste un problème.
 */
const AUTHENTICATION_ROUTES = [
  "/api/v1/auth/register",
  "/api/v1/auth/email-verification",
  "/api/v1/auth/login",
];

function isHandledQuotaRefusal(text: string, url: string): boolean {
  return (
    text.includes(`status of ${String(TOO_MANY_REQUESTS)}`) &&
    AUTHENTICATION_ROUTES.some((route) => new URL(url, "https://localhost").pathname === route)
  );
}

/**
 * Diagnostic de Chromium sans écran, pas de l'application : sans compositeur matériel, il recopie
 * l'image WebGL de la planète à chaque image. Absent avec une vraie carte graphique (trace du
 * 04/11/2026, console de l'accueil vide).
 */
const HEADLESS_WEBGL_READBACK = /GL Driver Message .*GPU stall due to ReadPixels/;

export function collectConsoleProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (message) => {
    const text = message.text();
    if (isHandledQuotaRefusal(text, message.location().url) || HEADLESS_WEBGL_READBACK.test(text)) {
      return;
    }
    if (message.type() === "error" || message.type() === "warning") {
      problems.push(`${message.type()} : ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => {
    problems.push(`exception : ${error.message}`);
  });
  return problems;
}

/** Boîte aux lettres de développement : les e-mails ne quittent jamais la machine. */
const MAILPIT_URL = process.env.E2E_MAILPIT_URL ?? "http://localhost:8025";

/** Phrase de passe des comptes créés par les parcours réels. */
export const E2E_PASSPHRASE = "les cours montent au printemps";

/**
 * Lien du dernier e-mail reçu, de cet objet s'il est donné, lu dans Mailpit : confirmation de
 * l'adresse, mot de passe oublié.
 */
export async function linkFromMailpit(
  page: Page,
  email: string,
  subject?: RegExp,
): Promise<string> {
  let link: string | undefined;
  await expect(async () => {
    const search = await page.request.get(`${MAILPIT_URL}/api/v1/search?query=to:${email}`);
    const { messages } = (await search.json()) as { messages: { ID: string; Subject: string }[] };
    // Le plus récent de l'objet attendu : un e-mail plus ancien (la confirmation de l'adresse) ne
    // compte pas, même s'il est le seul arrivé (AUD-37)
    const id = messages.find(
      (message) => subject === undefined || subject.test(message.Subject),
    )?.ID;
    expect(id).toBeDefined();
    const message = await page.request.get(`${MAILPIT_URL}/api/v1/message/${String(id)}`);
    const { Text } = (await message.json()) as { Text: string };
    link = /https:\/\/\S+#token=[\w-]+/.exec(Text)?.[0];
    expect(link).toBeDefined();
  }).toPass({ timeout: 10_000 });
  return String(link);
}

/** Les objets des e-mails reçus à une adresse, du plus récent au plus ancien (Mailpit). */
export async function subjectsFromMailpit(page: Page, email: string): Promise<string[]> {
  const search = await page.request.get(`${MAILPIT_URL}/api/v1/search?query=to:${email}`);
  const { messages } = (await search.json()) as { messages: { Subject: string }[] };
  return messages.map((message) => message.Subject);
}

/** Attente avant de recommencer un pas refusé par le quota d'authentification (2 jetons regagnés en 2 s). */
const RATE_LIMIT_PAUSE_MS = 3_000;
const MAX_AUTH_ATTEMPTS = 10;
/** Marge pour l'affichage du refus et la nouvelle soumission. */
const REFUSAL_DISPLAY_MS = 5_000;

/**
 * Un pas d'authentification (inscription, confirmation, connexion) mené comme un utilisateur
 * patient : tous les parcours partent de la même adresse IP, donc du même quota (30 requêtes par
 * minute, ADR-005 §6). C'est la réponse de l'appel lui-même qui fait foi : refusé (429), le pas
 * est recommencé un peu plus tard ; le quota n'est jamais relevé pour les tests.
 */
export async function patientStep(
  page: Page,
  endpoint: string,
  act: () => Promise<void>,
  success: Locator,
): Promise<void> {
  for (let attempt = 1; attempt <= MAX_AUTH_ATTEMPTS; attempt += 1) {
    const answered = page.waitForResponse(
      (response) => response.url().includes(endpoint) && response.request().method() !== "OPTIONS",
    );
    await act();
    const response = await answered;
    if (response.status() !== TOO_MANY_REQUESTS) {
      await expect(success).toBeVisible();
      return;
    }
    // L'attente du quota ne compte pas dans le temps imparti au parcours, qui mesure l'application
    test.setTimeout(test.info().timeout + RATE_LIMIT_PAUSE_MS + REFUSAL_DISPLAY_MS);
    await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_PAUSE_MS));
  }
  throw new Error("Quota d'authentification toujours dépassé après plusieurs essais");
}

/**
 * Nouveau client (rôle trader), adresse confirmée et connecté : un compte neuf par parcours, qui
 * part d'un état vide (aucun portefeuille) et peut être rejoué sans limite.
 */
export async function signInAsNewClient(page: Page, prefix: string): Promise<string> {
  const email = `${prefix}-${String(Date.now())}@floorlight.test`;
  await page.goto("/register");
  await page.getByLabel("Pseudonyme").fill(`Parcours ${prefix}`);
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(E2E_PASSPHRASE);
  await page.getByLabel("Confirmation du mot de passe").fill(E2E_PASSPHRASE);
  await patientStep(
    page,
    "/api/v1/auth/register",
    () => page.getByRole("button", { name: "Créer mon compte" }).click(),
    page.getByText("Vérifiez votre boîte aux lettres"),
  );
  const link = await linkFromMailpit(page, email);
  await patientStep(
    page,
    "/api/v1/auth/email-verification",
    async () => {
      // Le jeton est dans le fragment (#) : rouvrir le même lien ne recharge pas la page
      await page.goto("about:blank");
      await page.goto(link);
    },
    page.getByText("Adresse confirmée"),
  );
  await signIn(page, email, E2E_PASSPHRASE);
  return email;
}

/** Connexion réelle avec un compte de démonstration (plateforme démarrée et task seed lancé). */
export async function signIn(page: Page, email: string, password = DEMO_PASSWORD): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await patientStep(
    page,
    "/api/v1/auth/login",
    async () => {
      // Après un refus, l'écran efface le mot de passe : il est ressaisi à chaque essai
      await page.getByLabel("Mot de passe", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Se connecter" }).click();
    },
    page.getByRole("navigation", { name: "Navigation principale" }),
  );
}

/** Ouvre une session d'administrateur : réelle sur la plateforme, simulée sinon. */
export async function openAdminSession(page: Page): Promise<void> {
  if (isAgainstRunningStack) {
    await signIn(page, "admin@floorlight.test");
  } else {
    await mockAdminSession(page);
  }
}

/**
 * Les blocs du tableau de bord sous la ligne de flottaison ne se lisent qu'en devenant visibles
 * (NFR-01, ADR-094) : on descend jusqu'à chacun, comme un lecteur, jusqu'à ce qu'aucun n'attende.
 * Le tableau de bord d'un compte avec un portefeuille en a au moins un ; il n'existe qu'une fois
 * le portefeuille arrivé : on l'attend d'abord. Un bloc montré peut en contenir un autre.
 */
export async function revealDeferredSections(page: Page): Promise<void> {
  // EXT-205 : le portefeuille d'exemple de l'administrateur est replié ; on l'ouvre comme lui
  const fold = page.getByRole("button", { name: "Portefeuille d'exemple" });
  await expect(page.locator("[data-deferred-section]").or(fold).first()).toBeAttached();
  if ((await fold.count()) > 0 && (await fold.getAttribute("aria-expanded")) === "false") {
    await fold.click();
  }
  await expect(page.locator("[data-deferred-section]").first()).toBeAttached();
  const waiting = page.locator('[data-deferred-section="waiting"]');
  await expect(async () => {
    await page.evaluate(() => {
      document
        .querySelector('[data-deferred-section="waiting"]')
        ?.scrollIntoView({ block: "center" });
    });
    await expect(waiting).toHaveCount(0, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
}
