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
            threshold: "0.60",
            severity: "BLOCK",
            isPlatformDefault: false,
          },
        ],
      },
    }),
  );
}
