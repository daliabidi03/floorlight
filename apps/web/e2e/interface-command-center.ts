import type { CommandCenterResponse } from "../src/shared/lib/api/generated/core-api";

/**
 * Le Command Center de l'administrateur des parcours de l'interface seule (EXT-243, B.7) : le
 * Pouls des marchés et un événement au Radar ; ni position, ni prochaine étape (son tableau de
 * bord propre suit). Valeurs de test, jamais montrées hors des parcours.
 */
export const INTERFACE_COMMAND_CENTER: CommandCenterResponse = {
  generatedAt: "2026-11-27T21:16:00Z",
  pulse: {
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
      {
        item: {
          symbol: "SPX",
          name: "S&P 500",
          assetClass: "INDEX",
          marketCode: "NYSE",
          unit: "USD",
          provider: "YAHOO_FINANCE",
          providerName: "Yahoo Finance",
          lastValue: 7297.49,
          lastDay: "2026-11-27",
          changeRatio: 0.016,
          relativeVolume: null,
          hasSyntheticHistory: false,
          sources: [],
        },
        closes: [
          { day: "2026-11-26", close: 7182.78 },
          { day: "2026-11-27", close: 7297.49 },
        ],
      },
    ],
    movers: [],
    agenda: [],
    agendaSources: [],
  },
  position: null,
  radar: [
    {
      kind: "MOVE",
      importance: 73,
      subject: "HPQ",
      isHeld: false,
      move: { name: "HP Inc.", day: "2026-11-27", changeRatio: 0.1149, relativeVolume: 3 },
      anomaly: null,
      risk: null,
      news: null,
      agenda: null,
    },
  ],
  nextSteps: [],
  intelligence: { backtest: null, prediction: null, agent: null, stressTest: null, model: null },
};
