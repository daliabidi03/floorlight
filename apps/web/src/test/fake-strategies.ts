import type {
  BacktestResponse,
  BacktestSummaryResponse,
  Comparison,
  OperandSchema,
  StrategyRulesSchemaOutput,
  HistoryRangeResponse,
  JobResponse,
  StrategyResultResponse,
  StrategyTemplateResponse,
} from "@/shared/lib/api/generated/market-engine";

type Rules = StrategyRulesSchemaOutput;

const HOLD_RULES: Rules = {
  entry: [],
  entryMatch: "ALL",
  exit: [],
  exitMatch: "ANY",
  stopLoss: null,
  takeProfit: null,
};

function operand(
  kind: OperandSchema["kind"],
  period: number | null = null,
  value: number | null = null,
  width: number | null = null,
): OperandSchema {
  return { kind, period, width, value };
}

function crossover(fast: number, slow: number): Rules {
  return {
    entry: [{ left: operand("SMA", fast), comparison: "ABOVE", right: operand("SMA", slow) }],
    entryMatch: "ALL",
    exit: [{ left: operand("SMA", fast), comparison: "BELOW", right: operand("SMA", slow) }],
    exitMatch: "ANY",
    stopLoss: null,
    takeProfit: null,
  };
}

function threshold(
  kind: OperandSchema["kind"],
  period: number,
  entryValue: number,
  exitValue: number,
  entryComparison: Comparison = "BELOW",
  exitComparison: Comparison = "ABOVE",
): Rules {
  return {
    entry: [
      {
        left: operand(kind, period),
        comparison: entryComparison,
        right: operand("CONSTANT", null, entryValue),
      },
    ],
    entryMatch: "ALL",
    exit: [
      {
        left: operand(kind, period),
        comparison: exitComparison,
        right: operand("CONSTANT", null, exitValue),
      },
    ],
    exitMatch: "ANY",
    stopLoss: null,
    takeProfit: null,
  };
}

function meanReversion(): Rules {
  return {
    entry: [
      {
        left: operand("PRICE"),
        comparison: "BELOW",
        right: operand("BOLLINGER_LOWER", 20, null, 2),
      },
    ],
    entryMatch: "ALL",
    exit: [{ left: operand("PRICE"), comparison: "ABOVE", right: operand("SMA", 20) }],
    exitMatch: "ANY",
    stopLoss: null,
    takeProfit: null,
  };
}

/** La bibliothèque de market-engine (ANA-04), avec les mêmes bornes que le serveur. */
export const FAKE_TEMPLATES: StrategyTemplateResponse[] = [
  {
    id: "buy-and-hold",
    name: "Achat-conservation",
    description:
      "Acheter le premier jour, garder jusqu'au bout : la référence de toute comparaison.",
    worksWhen: "Quand le marché lui donne raison.",
    failsWhen: "Quand le marché lui donne tort.",
    parameters: [],
    rules: HOLD_RULES,
    rulesText: [
      "Acheter le lendemain de la première séance, une seule fois.",
      "Garder jusqu'à la fin de la période.",
    ],
  },
  {
    id: "moving-average-crossover",
    name: "Croisement de moyennes mobiles",
    description: "Investi tant que la moyenne courte est au-dessus de la longue.",
    worksWhen: "Quand le marché lui donne raison.",
    failsWhen: "Quand le marché lui donne tort.",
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
    rules: crossover(20, 50),
    rulesText: [
      "Acheter quand la moyenne mobile simple sur 20 séances est au-dessus de la moyenne mobile simple sur 50 séances.",
      "Vendre quand la moyenne mobile simple sur 20 séances est au-dessous de la moyenne mobile simple sur 50 séances.",
    ],
  },
  {
    id: "rsi-reversal",
    name: "RSI : survente et surachat",
    description: "Acheter sous le seuil de survente, vendre au-dessus du seuil de surachat.",
    worksWhen: "Quand le marché lui donne raison.",
    failsWhen: "Quand le marché lui donne tort.",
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
    rules: threshold("RSI", 14, 30, 70),
    rulesText: [
      "Acheter quand le RSI sur 14 séances est au-dessous de 30.",
      "Vendre quand le RSI sur 14 séances est au-dessus de 70.",
    ],
  },
  {
    id: "momentum",
    name: "Momentum",
    description: "Investi tant que le cours est plus haut qu'il y a N séances.",
    worksWhen: "Quand le marché lui donne raison.",
    failsWhen: "Quand le marché lui donne tort.",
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
    rules: threshold("MOMENTUM", 60, 0, 0, "ABOVE", "BELOW"),
    rulesText: [
      "Acheter quand la variation sur 60 séances est au-dessus de 0 %.",
      "Vendre quand la variation sur 60 séances est au-dessous de 0 %.",
    ],
  },
  {
    id: "mean-reversion",
    name: "Retour à la moyenne",
    description: "Acheter sous la bande basse de Bollinger, vendre au-dessus de la moyenne.",
    worksWhen: "Quand le marché lui donne raison.",
    failsWhen: "Quand le marché lui donne tort.",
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
    rules: meanReversion(),
    rulesText: [
      "Acheter quand le cours de clôture est au-dessous de la bande basse de Bollinger (20 séances, 2 écarts-types).",
      "Vendre quand le cours de clôture est au-dessus de la moyenne mobile simple sur 20 séances.",
    ],
  },
];

export const KO_RANGE: HistoryRangeResponse = {
  symbol: "KO",
  firstDay: "2007-01-03",
  lastDay: "2026-10-26",
  sessions: 4987,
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
    rules: templateId === "buy-and-hold" ? HOLD_RULES : crossover(20, 50),
    rulesText:
      templateId === "buy-and-hold"
        ? [
            "Acheter le lendemain de la première séance, une seule fois.",
            "Garder jusqu'à la fin de la période.",
          ]
        : [
            "Acheter quand la moyenne mobile simple sur 20 séances est au-dessus de la moyenne mobile simple sur 50 séances.",
          ],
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
    // Backtest calculé avant EXT-237 : mesures du journal et de la courbe non calculées
    performance: null,
    explanation: [
      { title: "Face à l'achat-conservation", sentences: [`${name} finit à +12,1 %.`] },
      {
        title: "En bref",
        sentences: ["Sur le passé seulement : ce n'est pas une promesse pour l'avenir."],
      },
    ],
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

/** Le résumé d'un backtest, tel que la liste de « Mes analyses » le reçoit (sans courbes). */
export function fakeBacktestSummary(backtest: BacktestResponse): BacktestSummaryResponse {
  return {
    id: backtest.id,
    name: backtest.name,
    symbol: backtest.symbol,
    currency: backtest.currency,
    firstDay: backtest.firstDay,
    lastDay: backtest.lastDay,
    initialCapital: backtest.initialCapital,
    isSynthetic: backtest.isSynthetic,
    createdAt: backtest.createdAt,
    strategies: backtest.strategies.map((strategy) => ({
      name: strategy.name,
      totalReturn: strategy.metrics.totalReturn,
    })),
  };
}
