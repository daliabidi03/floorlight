import type { Page } from "@playwright/test";

/** Portefeuille de l'interface seule (API simulée) : données de test, jamais montrées en vrai. */
export const INTERFACE_PORTFOLIO_ID = "aaaaaaaa-0000-0000-0000-000000000001";

const INTERFACE_PORTFOLIO = {
  id: INTERFACE_PORTFOLIO_ID,
  name: "Croissance",
  referenceCurrency: "USD",
  initialCapital: "100000.00",
  cash: "100000.00",
  investedValue: "0.00",
  totalValue: "100000.00",
  profitSinceStart: "0.00",
  isValuationComplete: true,
  openPositionCount: 0,
  createdAt: "2026-10-28T09:00:00Z",
  resetAt: null,
  // Comme le serveur : un portefeuille personnel (le profil cherche celui-là, EXT-102)
  kind: "PERSONAL",
  tradingOpensAt: null,
  tradingClosesAt: null,
  // Comme le serveur depuis l'ADR-107 D3 : aucune exécution, rien à dire de leur provenance
  executionProvenance: { modes: [], unrecordedCount: 0, isMixed: false },
};

const INTERFACE_JOURNAL = [
  {
    id: "bbbbbbbb-0000-0000-0000-000000000001",
    kind: "INITIAL_CAPITAL",
    currency: "USD",
    amount: "100000.00",
    cashAfter: "100000.00",
    symbol: null,
    quantity: null,
    price: null,
    priceCurrency: null,
    instrumentAmount: null,
    exchangeRate: null,
    exchangePairs: null,
    exchangeRateSource: null,
    exchangeRateAt: null,
    description: "Capital initial déposé",
    occurredAt: "2026-10-28T09:00:00Z",
  },
];

const INTERFACE_POSITION = {
  symbol: "KO",
  assetClass: "EQUITY",
  status: "OPEN",
  quantity: "10",
  averagePrice: "90",
  currency: "USD",
  costBasis: "900.90",
  lastPrice: "91.41",
  lastPriceAt: "2026-10-28T14:00:00Z",
  lastPriceSource: "REAL_DELAYED",
  marketValue: "914.10",
  unrealizedPnl: "13.20",
  unrealizedPnlRatio: "0.014652",
  realizedPnl: "0.00",
  closedQuantity: "0",
  averageExitPrice: null,
  openedAt: "2026-10-27T14:00:00Z",
  closedAt: null,
  closeReason: null,
};

const INTERFACE_ALLOCATION = {
  totalValue: "100000.00",
  byAssetClass: [
    { key: "CASH", value: "99085.90", share: "0.9909" },
    { key: "EQUITY", value: "914.10", share: "0.0091" },
  ],
  byCurrency: [{ key: "USD", value: "100000.00", share: "1.0000" }],
  isValuationComplete: true,
};

/** Rapport de risque (RSK-02) d'une action et d'une obligation, pour la structure de l'écran. */
const INTERFACE_RISK = {
  portfolioId: INTERFACE_PORTFOLIO_ID,
  referenceCurrency: "USD",
  status: "COMPLETE",
  confidence: 0.95,
  horizonDays: 1,
  observations: 252,
  firstDay: "2025-10-24",
  lastDay: "2026-10-26",
  totalValue: "100000.00",
  isValuationComplete: true,
  exposure: {
    grossExposure: 0.05,
    netExposure: 0.05,
    herfindahlIndex: 0.52,
    effectivePositions: 1.92,
  },
  periodReturn: 0.0812,
  annualizedVolatility: 0.1534,
  sharpeRatio: 0.31,
  sortinoRatio: 0.47,
  maxDrawdown: 0.1123,
  beta: 0.64,
  losses: [
    {
      method: "HISTORICAL",
      valueAtRisk: "152.34",
      valueAtRiskRatio: 0.0015,
      expectedShortfall: "201.12",
      expectedShortfallRatio: 0.002,
    },
    {
      method: "PARAMETRIC",
      valueAtRisk: "148.90",
      valueAtRiskRatio: 0.0015,
      expectedShortfall: "186.70",
      expectedShortfallRatio: 0.0019,
    },
    {
      method: "MONTE_CARLO",
      valueAtRisk: "150.10",
      valueAtRiskRatio: 0.0015,
      expectedShortfall: "190.45",
      expectedShortfallRatio: 0.0019,
    },
  ],
  positions: [
    {
      symbol: "KO",
      assetClass: "EQUITY",
      value: "914.10",
      weight: 0.0091,
      annualizedVolatility: 0.18,
      valueAtRisk: "16.20",
      beta: 0.71,
      yieldToMaturity: null,
      macaulayDuration: null,
      modifiedDuration: null,
      dv01: null,
      rateShockLoss: null,
    },
    {
      symbol: "UST-2031",
      assetClass: "BOND",
      value: "3940.00",
      weight: 0.0394,
      annualizedVolatility: 0.052,
      valueAtRisk: "21.00",
      beta: 0.02,
      yieldToMaturity: 0.0412,
      macaulayDuration: 4.51,
      modifiedDuration: 4.33,
      dv01: "1.71",
      rateShockLoss: "170.60",
    },
  ],
  correlations: [{ first: "KO", second: "UST-2031", coefficient: -0.12 }],
  bondValue: "3940.00",
  bondModifiedDuration: 4.33,
  bondDv01: "1.71",
  bondRateShockLoss: "170.60",
  diversificationScore: 18,
  diversificationLevel: "LOW",
  diversificationAssetClasses: 2,
  diversificationAverageCorrelation: -0.12,
  diversificationPositionsPoints: 9.6,
  diversificationClassesPoints: 8.3,
  diversificationCorrelationPoints: 0,
  largestPositionSymbol: "UST-2031",
  largestPositionShare: 0.81,
  diversificationAdvice: [
    "Diversification faible : 18 sur 100. Un accident sur une seule position pèserait lourd.",
    "UST-2031 pèse 81 % de vos positions : allégez-la, ou ajoutez d'autres positions.",
  ],
  benchmark: { symbol: "SPX", name: "S&P 500", isClosestAvailable: false },
  riskFreeRate: 0.0375,
  riskFreeRateZone: "US",
  riskFreeRatePeriod: "2026-09",
  riskFreeRateSource: "BIS_STATISTICS",
  marketMode: "REAL_DELAYED",
  hasSyntheticHistory: true,
  sources: [
    {
      code: "BIS_STATISTICS",
      name: "Banque des règlements internationaux",
      url: "https://data.bis.org",
      licence: "Réutilisation avec mention de la source",
      retrievedAt: "2026-10-28T01:00:00Z",
    },
  ],
  simulations: 10000,
  seed: 20261028,
  // Diversification (EXT-143) : mêmes positions que ci-dessus, le reste en liquidités
  allocations: [
    {
      dimension: "SECTOR",
      lines: [
        { key: "CASH", label: "Liquidités", weight: 0.9515 },
        { key: "GOVERNMENT", label: "Emprunts d'État", weight: 0.0394 },
        { key: "CONSUMER_STAPLES", label: "Consommation de base", weight: 0.0091 },
      ],
    },
    {
      dimension: "ZONE",
      lines: [
        { key: "CASH", label: "Liquidités", weight: 0.9515 },
        { key: "NORTH_AMERICA", label: "Amérique du Nord", weight: 0.0485 },
      ],
    },
    {
      dimension: "ASSET_CLASS",
      lines: [
        { key: "CASH", label: "Liquidités", weight: 0.9515 },
        { key: "BOND", label: "Obligations", weight: 0.0394 },
        { key: "EQUITY", label: "Actions", weight: 0.0091 },
      ],
    },
    {
      dimension: "CURRENCY",
      lines: [{ key: "USD", label: "USD", weight: 1 }],
    },
    {
      dimension: "INSTRUMENT",
      lines: [
        { key: "CASH", label: "Liquidités", weight: 0.9515 },
        { key: "UST-2031", label: "UST-2031", weight: 0.0394 },
        { key: "KO", label: "KO", weight: 0.0091 },
      ],
    },
  ],
  diversificationRatio: 1.12,
  topCorrelations: [{ first: "KO", second: "UST-2031", correlation: -0.12 }],
};

/** Un achat mesuré juste avant et juste après (RSK-04). */
const INTERFACE_RISK_SNAPSHOTS = {
  referenceCurrency: "USD",
  snapshots: [
    {
      executionId: "eeeeeeee-0000-0000-0000-000000000001",
      symbol: "AAPL",
      side: "BUY",
      quantity: "10",
      executedAt: "2026-10-28T14:05:00Z",
      value: { before: "100000.00", after: "99999.00" },
      exposure: { before: "0.000000", after: "0.010000" },
      weight: { before: "0.000000", after: "0.010000" },
      varRatio: { before: null, after: "0.000300" },
      varAmount: { before: null, after: "30.00" },
      volatility: { before: null, after: "0.240000" },
      diversification: { before: null, after: 12 },
    },
  ],
};

/** Une alerte ouverte par l'évolution des cours, puis une refermée (RSK-04). */
const INTERFACE_RISK_ALERTS = {
  alerts: [
    {
      id: "a1a1a1a1-0000-0000-0000-000000000001",
      kind: "MAX_POSITION_WEIGHT",
      subject: "AAPL",
      severity: "BLOCK",
      threshold: "0.6000",
      observedAtOpening: "0.652000",
      latestObserved: "0.661000",
      cause: "MARKET_MOVE",
      openedAt: "2026-10-28T14:05:00Z",
      checkedAt: "2026-10-28T14:20:00Z",
      resolvedAt: null,
      acknowledgedAt: null,
      isOpen: true,
      message: "AAPL : 66,1\u202f% du portefeuille, au-delà du seuil de blocage de 60\u202f%.",
      advice:
        "Tant qu'elle dépasse ce seuil, tout achat de AAPL est refusé ; vendez-en une partie, ou relevez le seuil.",
    },
    {
      id: "a1a1a1a1-0000-0000-0000-000000000002",
      kind: "MAX_DAILY_VAR",
      subject: null,
      severity: "WARN",
      threshold: "0.0300",
      observedAtOpening: "0.031200",
      latestObserved: "0.031200",
      cause: "AFTER_TRADE",
      openedAt: "2026-10-28T10:00:00Z",
      checkedAt: "2026-10-28T11:00:00Z",
      resolvedAt: "2026-10-28T11:00:00Z",
      acknowledgedAt: "2026-10-28T10:05:00Z",
      isOpen: false,
      message:
        "VaR 95\u202f% à 1 jour : 3,12\u202f% de la valeur, au-delà du seuil d'avertissement de 3\u202f%. Depuis, la part est repassée sous ce seuil.",
      advice: null,
    },
  ],
};

/** Performance (UI-05) : deux jours, et l'indice ramené au même départ. */
const INTERFACE_PERFORMANCE = {
  referenceCurrency: "USD",
  points: [
    { day: "2026-10-27", value: "100000.00" },
    { day: "2026-10-28", value: "100290.00" },
  ],
  benchmark: { symbol: "SPX", name: "S&P 500", isClosestAvailable: false },
  benchmarkPoints: [
    { day: "2026-10-27", value: "100000.00" },
    { day: "2026-10-28", value: "100200.00" },
  ],
  returns: [
    {
      period: "ONE_DAY",
      startDay: "2026-10-27",
      portfolioReturn: 0.0029,
      valueChange: "290.00",
      benchmarkReturn: 0.002,
      isSinceStart: false,
    },
    {
      period: "SINCE_START",
      startDay: "2026-10-27",
      portfolioReturn: 0.0029,
      valueChange: "290.00",
      benchmarkReturn: 0.002,
      isSinceStart: true,
    },
  ],
  realizedPnl: "39.10",
  unrealizedPnl: "250.90",
  isUnrealizedComplete: true,
  marketMode: "REAL_DELAYED",
  sources: [],
  hasSyntheticHistory: false,
};

/**
 * Tableau de bord (UI-02, ADR-013 D6) : la disposition par défaut d'un trader, planète en tête,
 * marchés en direct ensuite.
 */
const TRADER_WIDGETS = [
  { code: "MARKETS_PLANET", label: "La planète des marchés" },
  { code: "NEWS", label: "Marchés en direct" },
  { code: "PERFORMANCE", label: "Performance" },
  { code: "ALLOCATION", label: "Répartition" },
  { code: "RISK_SUMMARY", label: "Risque du portefeuille" },
  { code: "POSITIONS", label: "Positions en direct" },
  { code: "RISK_ALERTS", label: "Alertes de risque" },
  { code: "POSITION_NEWS", label: "Actualités de mes positions" },
  { code: "RECENT_TRANSACTIONS", label: "Dernières transactions" },
];
const INTERFACE_DASHBOARD = {
  widgets: TRADER_WIDGETS,
  isDefault: true,
  available: [...TRADER_WIDGETS, { code: "PORTFOLIO_SUMMARY", label: "Mon portefeuille" }],
};

/** Feu du portefeuille tel qu'il est (RSK-01, ADR-013 D7) : AAPL au-delà du blocage. */
const INTERFACE_RISK_LIGHT = {
  referenceCurrency: "USD",
  score: 100,
  light: "RED",
  reasons: [
    "Au-delà du seuil de blocage : AAPL : 66,1 % du portefeuille, plus de 60 % : un ordre qui l'augmente est bloqué, un ordre qui la réduit passe.",
  ],
  usages: [
    {
      kind: "MAX_POSITION_WEIGHT",
      subject: "AAPL",
      warningThreshold: "0.4000",
      blockingThreshold: "0.6000",
      share: "0.661000",
      score: 100,
      level: "BLOCKING",
    },
  ],
  isVarMeasured: true,
  measuredAt: "2026-10-28T15:20:00Z",
};

/** Réponses simulées des portefeuilles (TRD-04) pour vérifier la structure des écrans. */
export async function mockPortfolios(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.endsWith("/api/v1/portfolios"),
    (route) => route.fulfill({ json: [INTERFACE_PORTFOLIO] }),
  );
  await page.route(`**/api/v1/portfolios/${INTERFACE_PORTFOLIO_ID}`, (route) =>
    route.fulfill({ json: INTERFACE_PORTFOLIO }),
  );
  await page.route(`**/api/v1/portfolios/${INTERFACE_PORTFOLIO_ID}/transactions`, (route) =>
    route.fulfill({ json: INTERFACE_JOURNAL }),
  );
  await page.route(
    (url) => url.pathname.endsWith(`/api/v1/portfolios/${INTERFACE_PORTFOLIO_ID}/positions`),
    (route) =>
      route.fulfill({
        json:
          new URL(route.request().url()).searchParams.get("status") === "CLOSED"
            ? []
            : [INTERFACE_POSITION],
      }),
  );
  await page.route(`**/api/v1/portfolios/${INTERFACE_PORTFOLIO_ID}/allocation`, (route) =>
    route.fulfill({ json: INTERFACE_ALLOCATION }),
  );
  await page.route(`**/api/v1/portfolios/${INTERFACE_PORTFOLIO_ID}/risk`, (route) =>
    route.fulfill({ json: INTERFACE_RISK }),
  );
  await page.route(`**/api/v1/portfolios/${INTERFACE_PORTFOLIO_ID}/risk-light`, (route) =>
    route.fulfill({ json: INTERFACE_RISK_LIGHT }),
  );
  await page.route("**/api/v1/me/dashboard", (route) =>
    route.fulfill({ json: INTERFACE_DASHBOARD }),
  );
  await page.route(`**/api/v1/portfolios/${INTERFACE_PORTFOLIO_ID}/performance`, (route) =>
    route.fulfill({ json: INTERFACE_PERFORMANCE }),
  );
  await page.route(`**/api/v1/portfolios/${INTERFACE_PORTFOLIO_ID}/risk-alerts`, (route) =>
    route.fulfill({ json: INTERFACE_RISK_ALERTS }),
  );
  await page.route(`**/api/v1/portfolios/${INTERFACE_PORTFOLIO_ID}/risk-snapshots`, (route) =>
    route.fulfill({ json: INTERFACE_RISK_SNAPSHOTS }),
  );
  await page.route(`**/api/v1/portfolios/${INTERFACE_PORTFOLIO_ID}/risk-limits`, (route) =>
    route.fulfill({
      json: {
        referenceCurrency: "USD",
        rules: [
          {
            kind: "MAX_POSITION_WEIGHT",
            target: null,
            threshold: "0.40",
            severity: "WARN",
            isPlatformDefault: true,
          },
          {
            kind: "MAX_POSITION_WEIGHT",
            target: null,
            threshold: "0.60",
            severity: "BLOCK",
            isPlatformDefault: true,
          },
          {
            kind: "MAX_ASSET_CLASS_WEIGHT",
            target: null,
            threshold: "0.80",
            severity: "WARN",
            isPlatformDefault: true,
          },
          {
            kind: "MAX_CURRENCY_WEIGHT",
            target: null,
            threshold: "0.60",
            severity: "WARN",
            isPlatformDefault: true,
          },
          {
            kind: "MAX_DAILY_VAR",
            target: null,
            threshold: "0.03",
            severity: "WARN",
            isPlatformDefault: true,
          },
          {
            kind: "MAX_POSITION_WEIGHT",
            target: "KO",
            threshold: "0.70",
            severity: "BLOCK",
            isPlatformDefault: false,
          },
        ],
      },
    }),
  );
}
