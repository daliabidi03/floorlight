import type {
  BacktestResponse,
  HistoryRangeResponse,
  JobResponse,
  StrategyResultResponse,
  StrategyTemplateResponse,
} from "@/shared/lib/api/generated/market-engine";

/** La bibliothèque de market-engine (ANA-04), avec les mêmes bornes que le serveur. */
export const FAKE_TEMPLATES: StrategyTemplateResponse[] = [
  {
    id: "buy-and-hold",
    name: "Achat-conservation",
    description:
      "Acheter le premier jour, garder jusqu'au bout : la référence de toute comparaison.",
    parameters: [],
  },
  {
    id: "moving-average-crossover",
    name: "Croisement de moyennes mobiles",
    description: "Investi tant que la moyenne courte est au-dessus de la longue.",
    parameters: [
      {
        name: "fast",
        label: "Moyenne courte",
        default: 20,
        minimum: 2,
        maximum: 100,
        step: 1,
        unit: "séances",
      },
      {
        name: "slow",
        label: "Moyenne longue",
        default: 50,
        minimum: 5,
        maximum: 250,
        step: 1,
        unit: "séances",
      },
    ],
  },
  {
    id: "rsi-reversal",
    name: "RSI : survente et surachat",
    description: "Acheter sous le seuil de survente, vendre au-dessus du seuil de surachat.",
    parameters: [
      {
        name: "period",
        label: "Période du RSI",
        default: 14,
        minimum: 2,
        maximum: 50,
        step: 1,
        unit: "séances",
      },
      {
        name: "oversold",
        label: "Seuil de survente",
        default: 30,
        minimum: 5,
        maximum: 50,
        step: 1,
        unit: "points",
      },
      {
        name: "overbought",
        label: "Seuil de surachat",
        default: 70,
        minimum: 50,
        maximum: 95,
        step: 1,
        unit: "points",
      },
    ],
  },
  {
    id: "momentum",
    name: "Momentum",
    description: "Investi tant que le cours est plus haut qu'il y a N séances.",
    parameters: [
      {
        name: "period",
        label: "Recul",
        default: 60,
        minimum: 5,
        maximum: 250,
        step: 1,
        unit: "séances",
      },
    ],
  },
  {
    id: "mean-reversion",
    name: "Retour à la moyenne",
    description: "Acheter sous la bande basse de Bollinger, vendre au-dessus de la moyenne.",
    parameters: [
      {
        name: "period",
        label: "Période",
        default: 20,
        minimum: 5,
        maximum: 100,
        step: 1,
        unit: "séances",
      },
      {
        name: "width",
        label: "Largeur des bandes",
        default: 2,
        minimum: 1,
        maximum: 3,
        step: 0.5,
        unit: "écarts-types",
      },
    ],
  },
];

export const KO_RANGE: HistoryRangeResponse = {
  symbol: "KO",
  firstDay: "2007-01-03",
  lastDay: "2026-10-26",
  isSynthetic: false,
};

export function fakeJob(overrides: Partial<JobResponse> = {}): JobResponse {
  return {
    jobId: "j0000000-0000-0000-0000-000000000001",
    kind: "backtest",
    status: "QUEUED",
    progress: 0,
    message: "En attente",
    resultId: null,
    error: null,
    createdAt: "2026-10-31T09:00:00Z",
    startedAt: null,
    finishedAt: null,
    ...overrides,
  };
}

function fakeStrategy(
  key: string,
  name: string,
  templateId: string,
  values: string[],
  totalReturn: number,
): StrategyResultResponse {
  return {
    key,
    name,
    templateId,
    parameters: {},
    metrics: {
      finalValue: values.at(-1) ?? "0",
      totalReturn,
      annualizedReturn: totalReturn / 2,
      annualizedVolatility: 0.214,
      sharpeRatio: 0.83,
      maxDrawdown: 0.099,
      tradeCount: templateId === "buy-and-hold" ? 1 : 7,
      feesPaid: "9.91",
      executionCosts: "9.90",
      tradingDays: values.length,
    },
    equity: values.map((value, index) => ({
      day: ["2026-10-22", "2026-10-23", "2026-10-26"][index] ?? "2026-10-26",
      value,
    })),
    trades: [],
  };
}

/** Un backtest de Coca-Cola : l'achat-conservation finit à +12,1 %, le croisement à +23,4 %. */
export function fakeBacktest(overrides: Partial<BacktestResponse> = {}): BacktestResponse {
  return {
    id: "b0000000-0000-0000-0000-000000000001",
    jobId: "j0000000-0000-0000-0000-000000000001",
    name: "KO du 26/10/2021 au 26/10/2026",
    symbol: "KO",
    currency: "USD",
    firstDay: "2026-10-22",
    lastDay: "2026-10-26",
    initialCapital: "10000",
    isSynthetic: false,
    sources: [
      {
        code: "YAHOO",
        name: "Yahoo Finance",
        url: null,
        licence: "usage personnel",
        retrievedAt: "2026-10-27T08:00:00Z",
      },
    ],
    executionModelVersion: "1.0.0",
    executionParametersVersion: 3,
    riskFreeRate: 0,
    createdAt: "2026-10-31T09:00:12Z",
    strategies: [
      fakeStrategy(
        "s1",
        "Achat-conservation",
        "buy-and-hold",
        ["10000.00", "10970.19", "11210.00"],
        0.121,
      ),
      fakeStrategy(
        "s2",
        "Croisement de moyennes mobiles",
        "moving-average-crossover",
        ["10000.00", "11500.00", "12340.00"],
        0.234,
      ),
    ],
    ...overrides,
  };
}
