import type {
  CommandCenterResponse,
  PulseResponse,
  RadarEventResponse,
} from "@/shared/lib/api/generated/core-api";

/** Le pouls d'une séance haussière modérée, quatre indices dont le TUNINDEX simulé. */
export function fakePulse(overrides: Partial<PulseResponse> = {}): PulseResponse {
  const index = (
    symbol: string,
    name: string,
    value: number,
    change: number,
    provider: string | null,
  ) => ({
    item: {
      symbol,
      name,
      assetClass: "INDEX",
      marketCode: null,
      unit: "USD",
      provider,
      providerName: provider === null ? null : "Yahoo Finance",
      lastValue: value,
      lastDay: "2026-11-27",
      changeRatio: change,
      relativeVolume: null,
      hasSyntheticHistory: provider === null,
      sources: [],
    },
    closes: [
      { day: "2026-11-26", close: value * 0.99 },
      { day: "2026-11-27", close: value },
    ],
  });
  return {
    measuredAt: "2026-11-27T21:15:00Z",
    marketMode: "REAL_DELAYED",
    regime: {
      direction: "RISING",
      strength: "MODERATE",
      volatilityLevel: "LOW",
      score: 1,
      advancingShare: 0.58,
      indexTrend: 0.021,
      volatility: 0.149,
      trendSymbols: ["SPX", "SX5E", "CAC40"],
      sessions: 20,
    },
    breadth: { advancing: 579, declining: 416, unchanged: 3, advancingShare: 0.582 },
    benchmarkVolatility: {
      symbol: "SPX",
      name: "S&P 500",
      value: 0.149,
      lastDay: "2026-11-27",
      sessions: 20,
      hasSyntheticHistory: false,
    },
    instrumentsFollowed: 998,
    indices: [
      index("SPX", "S&P 500", 7297.49, 0.016, "YAHOO_FINANCE"),
      index("SX5E", "Euro Stoxx 50", 5712.4, 0.0112, "YAHOO_FINANCE"),
      index("CAC40", "CAC 40", 8214.55, 0.0136, "YAHOO_FINANCE"),
      index("TUNINDEX", "TUNINDEX", 18703.05, 0.0008, null),
    ],
    movers: [],
    agenda: [],
    agendaSources: [],
    ...overrides,
  };
}

/** Un événement du Radar : la plus forte hausse du jour, détenue. */
export function fakeMoveEvent(overrides: Partial<RadarEventResponse> = {}): RadarEventResponse {
  return {
    kind: "MOVE",
    importance: 83,
    subject: "HPQ",
    isHeld: false,
    move: { name: "HP Inc.", day: "2026-11-27", changeRatio: 0.1149, relativeVolume: 3 },
    anomaly: null,
    risk: null,
    news: null,
    agenda: null,
    ...overrides,
  };
}

/** Le Command Center d'un apprenant : un portefeuille, un événement, une leçon, aucune analyse. */
export function fakeCommandCenter(
  overrides: Partial<CommandCenterResponse> = {},
): CommandCenterResponse {
  const portfolio = {
    id: "portfolio-1",
    name: "Portefeuille d'exemple",
    referenceCurrency: "USD",
    kind: "EXAMPLE",
  };
  return {
    generatedAt: "2026-11-27T21:16:00Z",
    pulse: fakePulse(),
    position: {
      portfolios: [portfolio],
      active: {
        portfolio,
        totalValue: "100290.38",
        cash: "61156.78",
        initialCapital: "100000.00",
        investedValue: "39133.60",
        isValuationComplete: true,
        positionCount: 7,
        assetClassCount: 4,
        exposure: [
          { assetClass: "EQUITY", share: "0.2" },
          { assetClass: "FOREX", share: "0.11" },
          { assetClass: "BOND", share: "0.05" },
          { assetClass: "COMMODITY", share: "0.03" },
          { assetClass: "CASH", share: "0.61" },
        ],
        dayChange: {
          startDay: "2026-11-26",
          isSinceStart: false,
          startValue: 100106.18,
          endValue: 100290.38,
          simpleReturn: 0.00184,
        },
        curve: [
          { day: "2026-11-24", value: 100000 },
          { day: "2026-11-26", value: 100106.18 },
          { day: "2026-11-27", value: 100290.38 },
        ],
        benchmarkSymbol: "SPX",
        benchmarkName: "S&P 500",
        benchmarkCurve: [
          { day: "2026-11-24", value: 7100 },
          { day: "2026-11-26", value: 7182.78 },
          { day: "2026-11-27", value: 7297.49 },
        ],
        valueAtRisk: {
          confidence: 0.95,
          horizonDays: 1,
          amount: 416.74,
          ratio: 0.0042,
          lastDay: "2026-11-27",
          marketMode: "REAL_DELAYED",
          hasSyntheticHistory: false,
        },
        marketMode: "REAL_DELAYED",
        hasSyntheticHistory: false,
      },
    },
    radar: [fakeMoveEvent()],
    nextSteps: [
      {
        kind: "LESSON",
        lesson: {
          courseLevel: "BEGINNER",
          courseTitle: "Débutant",
          lessonSlug: "lire-un-prix",
          lessonTitle: "Lire un prix",
          position: 4,
          lessonCount: 12,
          passedCount: 3,
        },
        competition: null,
        instrument: null,
        strategies: null,
        stressTest: null,
        allocation: null,
        aiAnalysis: null,
      },
      {
        kind: "ANALYZE_INSTRUMENT",
        lesson: null,
        competition: null,
        instrument: { symbol: "KO", isLargestPosition: true },
        strategies: null,
        stressTest: null,
        allocation: null,
        aiAnalysis: null,
      },
      {
        kind: "EXPLORE_ALLOCATION",
        lesson: null,
        competition: null,
        instrument: null,
        strategies: null,
        stressTest: null,
        allocation: { positionCount: 7, assetClassCount: 4 },
        aiAnalysis: null,
      },
    ],
    intelligence: { backtest: null, prediction: null, agent: null, stressTest: null, model: null },
    ...overrides,
  };
}
