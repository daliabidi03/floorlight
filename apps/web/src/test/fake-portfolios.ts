import type {
  AllocationResponse,
  PortfolioPerformanceResponse,
  PortfolioResponse,
  PortfolioRiskLightResponse,
  PortfolioRiskResponse,
  RiskAlertResponse,
  RiskLimitsResponse,
  RiskSnapshotResponse,
  PortfolioTransactionResponse,
  PositionResponse,
} from "@/shared/lib/api/generated/core-api";

/** Portefeuille de test : 100 000 USD tout en liquidités, sauf ce qui est précisé. */
export function fakePortfolio(overrides: Partial<PortfolioResponse> = {}): PortfolioResponse {
  return {
    id: "aaaaaaaa-0000-0000-0000-000000000001",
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
    kind: "PERSONAL",
    tradingOpensAt: null,
    tradingClosesAt: null,
    executionProvenance: { modes: [], unrecordedCount: 0, isMixed: false },
    ...overrides,
  };
}

/** Ligne du journal : le dépôt du capital initial, sauf ce qui est précisé. */
export function fakeJournalLine(
  overrides: Partial<PortfolioTransactionResponse> = {},
): PortfolioTransactionResponse {
  return {
    id: "bbbbbbbb-0000-0000-0000-000000000001",
    kind: "INITIAL_CAPITAL",
    currency: "USD",
    amount: "100000.00",
    cashAfter: "100000.00",
    realizedPnl: null,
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
    ...overrides,
  };
}

/** Position de test : 10 KO achetées 100 USD, à 112 USD (+12 %), sauf ce qui est précisé. */
export function fakePosition(overrides: Partial<PositionResponse> = {}): PositionResponse {
  return {
    symbol: "KO",
    assetClass: "EQUITY",
    status: "OPEN",
    quantity: "10",
    averagePrice: "100",
    currency: "USD",
    costBasis: "1000.00",
    lastPrice: "112",
    lastPriceAt: "2026-10-28T14:00:00Z",
    lastPriceSource: "REAL_DELAYED",
    marketValue: "1120.00",
    unrealizedPnl: "120.00",
    unrealizedPnlRatio: "0.120000",
    realizedPnl: "0.00",
    closedQuantity: "0",
    averageExitPrice: null,
    openedAt: "2026-10-26T10:00:00Z",
    closedAt: null,
    closeReason: null,
    ...overrides,
  };
}

/** Répartition de test : 68 % de liquidités, 21 % d'actions, 11 % de devises. */
export function fakeAllocation(overrides: Partial<AllocationResponse> = {}): AllocationResponse {
  return {
    totalValue: "10000.00",
    byAssetClass: [
      { key: "CASH", value: "6800.00", share: "0.6800" },
      { key: "EQUITY", value: "2100.00", share: "0.2100" },
      { key: "FOREX", value: "1100.00", share: "0.1100" },
    ],
    byCurrency: [
      { key: "USD", value: "8900.00", share: "0.8900" },
      { key: "EUR", value: "1100.00", share: "0.1100" },
    ],
    isValuationComplete: true,
    ...overrides,
  };
}

/**
 * Rapport de risque de test (RSK-02) : 10 000 USD, Coca-Cola et une obligation du Trésor, sur
 * 252 séances ; historique en partie synthétique, en mode Réel différé.
 */
export function fakeRisk(overrides: Partial<PortfolioRiskResponse> = {}): PortfolioRiskResponse {
  return {
    portfolioId: "aaaaaaaa-0000-0000-0000-000000000001",
    referenceCurrency: "USD",
    status: "COMPLETE",
    confidence: 0.95,
    horizonDays: 1,
    observations: 252,
    firstDay: "2025-10-24",
    lastDay: "2026-10-26",
    totalValue: "10000.00",
    isValuationComplete: true,
    exposure: {
      grossExposure: 0.8,
      netExposure: 0.8,
      herfindahlIndex: 0.52,
      effectivePositions: 1.923,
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
        valueAtRiskRatio: 0.0152,
        expectedShortfall: "201.12",
        expectedShortfallRatio: 0.0201,
      },
      {
        method: "PARAMETRIC",
        valueAtRisk: "148.90",
        valueAtRiskRatio: 0.0149,
        expectedShortfall: "186.70",
        expectedShortfallRatio: 0.0187,
      },
      {
        method: "MONTE_CARLO",
        valueAtRisk: "150.10",
        valueAtRiskRatio: 0.015,
        expectedShortfall: "190.45",
        expectedShortfallRatio: 0.019,
      },
    ],
    positions: [
      {
        symbol: "KO",
        assetClass: "EQUITY",
        value: "4800.00",
        weight: 0.48,
        annualizedVolatility: 0.18,
        valueAtRisk: "81.20",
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
        value: "3200.00",
        weight: 0.32,
        annualizedVolatility: 0.052,
        valueAtRisk: "17.60",
        beta: 0.02,
        yieldToMaturity: 0.0412,
        macaulayDuration: 4.51,
        modifiedDuration: 4.33,
        dv01: "1.39",
        rateShockLoss: "138.56",
      },
    ],
    correlations: [{ first: "KO", second: "UST-2031", coefficient: -0.12 }],
    bondValue: "3200.00",
    bondModifiedDuration: 4.33,
    bondDv01: "1.39",
    bondRateShockLoss: "138.56",
    diversificationScore: 43,
    diversificationLevel: "MEDIUM",
    diversificationAssetClasses: 2,
    diversificationAverageCorrelation: -0.12,
    diversificationPositionsPoints: 9.6,
    diversificationClassesPoints: 8.3,
    diversificationCorrelationPoints: 25,
    largestPositionSymbol: "KO",
    largestPositionShare: 0.6,
    diversificationAdvice: [
      "KO pèse 60 % de vos positions : allégez-la, ou ajoutez d'autres positions.",
      "L'équivalent de 1,9 positions de même taille : répartir sur davantage de positions réduit le risque propre à chacune.",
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
        licence: "Conditions de la BRI : réutilisation avec mention de la source",
        retrievedAt: "2026-10-28T01:00:00Z",
      },
      {
        code: "SYNTHETIC",
        name: "Historique synthétique Floorlight",
        url: null,
        licence: "Données synthétiques générées par le simulateur",
        retrievedAt: null,
      },
    ],
    simulations: 10000,
    seed: 20261028,
    // Répartition (EXT-143) : 4 800 de Coca-Cola, 3 200 d'obligation américaine, 2 000 de liquidités
    allocations: [
      {
        dimension: "INSTRUMENT",
        lines: [
          { key: "KO", label: "KO", weight: 0.48 },
          { key: "UST-2031", label: "UST-2031", weight: 0.32 },
          { key: "CASH", label: "Liquidités", weight: 0.2 },
        ],
      },
      {
        dimension: "ASSET_CLASS",
        lines: [
          { key: "EQUITY", label: "Actions", weight: 0.48 },
          { key: "BOND", label: "Obligations", weight: 0.32 },
          { key: "CASH", label: "Liquidités", weight: 0.2 },
        ],
      },
      {
        dimension: "SECTOR",
        lines: [
          { key: "CONSUMER_STAPLES", label: "Consommation de base", weight: 0.48 },
          { key: "NOT_EQUITY", label: "Hors actions", weight: 0.32 },
          { key: "CASH", label: "Liquidités", weight: 0.2 },
        ],
      },
      {
        dimension: "ZONE",
        lines: [
          { key: "NORTH_AMERICA", label: "Amérique du Nord", weight: 0.8 },
          { key: "CASH", label: "Liquidités", weight: 0.2 },
        ],
      },
      { dimension: "CURRENCY", lines: [{ key: "USD", label: "USD", weight: 1 }] },
    ],
    diversificationRatio: 1.21,
    topCorrelations: [{ first: "KO", second: "UST-2031", correlation: -0.12 }],
    ...overrides,
  };
}

/** Limites de la plateforme, telles que les rend un portefeuille neuf (RSK-03, ADR-012 D14, D21). */
export function fakeRiskLimits(overrides: Partial<RiskLimitsResponse> = {}): RiskLimitsResponse {
  return {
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
    ],
    ...overrides,
  };
}

/** Un achat de 10 AAPL mesuré juste avant et juste après (RSK-04) : 10 000 USD au départ. */
export function fakeRiskSnapshot(
  overrides: Partial<RiskSnapshotResponse> = {},
): RiskSnapshotResponse {
  return {
    executionId: "eeeeeeee-0000-0000-0000-000000000001",
    symbol: "AAPL",
    side: "BUY",
    quantity: "10",
    executedAt: "2026-10-28T14:05:00Z",
    value: { before: "10000.00", after: "9999.00" },
    exposure: { before: "0.000000", after: "0.100010" },
    weight: { before: "0.000000", after: "0.100010" },
    varRatio: { before: null, after: "0.012000" },
    varAmount: { before: null, after: "120.00" },
    volatility: { before: null, after: "0.150000" },
    diversification: { before: null, after: 18 },
    ...overrides,
  };
}

/** Apple au-delà du seuil de blocage de la plateforme (60 %) après une hausse des cours (RSK-04). */
export function fakeRiskAlert(overrides: Partial<RiskAlertResponse> = {}): RiskAlertResponse {
  return {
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
    ...overrides,
  };
}

/** Deux jours : 10 000 puis 10 290 USD ; S&P 500 ramené au même départ, 10 200 (UI-05). */
export function fakePerformance(
  overrides: Partial<PortfolioPerformanceResponse> = {},
): PortfolioPerformanceResponse {
  return {
    referenceCurrency: "USD",
    points: [
      { day: "2026-10-27", value: "10000.00" },
      { day: "2026-10-28", value: "10290.00" },
    ],
    benchmark: { symbol: "SPX", name: "S&P 500", isClosestAvailable: false },
    benchmarkPoints: [
      { day: "2026-10-27", value: "10000.00" },
      { day: "2026-10-28", value: "10200.00" },
    ],
    returns: [
      {
        period: "SINCE_START",
        startDay: "2026-10-27",
        portfolioReturn: 0.029,
        valueChange: "290.00",
        benchmarkReturn: 0.02,
        isSinceStart: true,
      },
      {
        period: "ONE_DAY",
        startDay: "2026-10-27",
        portfolioReturn: 0.029,
        valueChange: "290.00",
        benchmarkReturn: 0.02,
        isSinceStart: false,
      },
      {
        period: "ONE_MONTH",
        startDay: "2026-10-27",
        portfolioReturn: 0.029,
        valueChange: "290.00",
        benchmarkReturn: 0.02,
        isSinceStart: true,
      },
    ],
    realizedPnl: "39.10",
    unrealizedPnl: "-12.40",
    isUnrealizedComplete: true,
    marketMode: "REAL_DELAYED",
    sources: [
      {
        code: "SYNTHETIC",
        name: "Historique synthétique",
        url: null,
        licence: "Données synthétiques",
        retrievedAt: null,
      },
    ],
    hasSyntheticHistory: true,
    ...overrides,
  };
}

/**
 * Feu de risque du portefeuille tel qu'il est (RSK-01) : Coca-Cola à 45 %, entre l'avertissement
 * (40 %) et le blocage (60 %) : 60 + 40 × (0,45 − 0,40) / 0,20 = 70, feu orange.
 */
export function fakeRiskLight(
  overrides: Partial<PortfolioRiskLightResponse> = {},
): PortfolioRiskLightResponse {
  return {
    referenceCurrency: "USD",
    score: 70,
    light: "ORANGE",
    reasons: [
      "Avertissement : KO : 45,0 % du portefeuille, au-delà du seuil d'avertissement de 40 % ; un ordre qui l'augmente serait bloqué au-delà de 60 %.",
      "Actions : 45,0 % du portefeuille (avertissement au-delà de 80 %).",
    ],
    usages: [
      {
        kind: "MAX_POSITION_WEIGHT",
        subject: "KO",
        warningThreshold: "0.4000",
        blockingThreshold: "0.6000",
        share: "0.450000",
        score: 70,
        level: "WARNING",
      },
    ],
    isVarMeasured: true,
    measuredAt: "2026-10-28T14:00:00Z",
    ...overrides,
  };
}
