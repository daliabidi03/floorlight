import type {
  AgentRunResponse,
  AgentRunSummaryResponse,
  ComparisonResponse,
  DecisionResponse,
} from "@/shared/lib/api/generated/ai-service";

const COMPARISON: ComparisonResponse[] = [
  {
    code: "AGENT",
    label: "Agent PPO",
    totalReturn: 0.08,
    annualVolatility: 0.12,
    sharpe: 0.6,
    maxDrawdown: 0.05,
    trades: 2,
    exposure: 0.4,
  },
  {
    code: "BUY_AND_HOLD",
    label: "Achat conservé",
    totalReturn: 0.12,
    annualVolatility: 0.18,
    sharpe: 0.7,
    maxDrawdown: 0.2,
    trades: 1,
    exposure: 1,
  },
  {
    code: "CROSSOVER",
    label: "Croisement de moyennes",
    totalReturn: 0.03,
    annualVolatility: 0.1,
    sharpe: 0.2,
    maxDrawdown: 0.1,
    trades: 4,
    exposure: 0.5,
  },
];

function decision(day: string, action: string, isInvested: boolean): DecisionResponse {
  return {
    day,
    close: 70.5,
    action,
    actionLabel: { BUY: "Acheter", SELL: "Vendre", HOLD: "Rester" }[action] ?? action,
    isInvested,
    confidence: 0.62,
    regime: "UP_CALM",
    why: "Surtout le rendement sur 5 séances, puis la volatilité sur 20 séances.",
    reasons: [
      {
        feature: "rendement_5j",
        label: "le rendement sur 5 séances",
        value: 0.03,
        unit: "PERCENT",
        effect: 0.11,
      },
      {
        feature: "rsi_14",
        label: "le RSI sur 14 séances",
        value: 62.4,
        unit: "INDEX",
        effect: -0.03,
      },
    ],
    baseConfidence: 0.54,
    limeWeights: [
      { feature: "rendement_5j", label: "le rendement sur 5 séances", effect: 0.09 },
      { feature: "rsi_14", label: "le RSI sur 14 séances", effect: -0.01 },
    ],
    review: null,
  };
}

/** Un entraînement de l'agent sur KO, au format d'ai-service. */
export function fakeAgentRun(overrides: Partial<AgentRunResponse> = {}): AgentRunResponse {
  return {
    id: "run-1",
    symbol: "KO",
    algorithm: "PPO",
    computedAt: "2026-11-06T09:00:00Z",
    testFirstDay: "2025-11-06",
    testLastDay: "2026-11-05",
    isSynthetic: false,
    comparison: COMPARISON,
    currency: "USD",
    seed: 20261106,
    trainingSteps: 40000,
    // La fiche du modèle et ses limites, comme l'ai-service les rend depuis le 17/11/2026 (EXT-148)
    modelCard: [
      { label: "Méthode", value: "apprentissage par renforcement, PPO (Stable-Baselines3)" },
      { label: "Récompense", value: "ln(V1 / V0), moins λ fois la baisse record ; λ = 1" },
      { label: "Version", value: "a1b2c3" },
    ],
    limits: ["Une seule graine : un autre tirage donnerait un autre agent, et d'autres chiffres."],
    modelRunId: "a1b2c3",
    trainFirstDay: "2021-11-05",
    trainLastDay: "2025-11-05",
    averageCostRatio: 0.0013,
    currentRegime: "UP_CALM",
    currentRegimeLabel: "Hausse calme",
    proposedStrategy: "Suivre la tendance, en gardant un stop.",
    regimes: [
      {
        regime: "UP_CALM",
        label: "Hausse calme",
        strategy: "Suivre la tendance",
        sessions: 1,
        exposure: 1,
      },
      {
        regime: "DOWN_VOLATILE",
        label: "Baisse agitée",
        strategy: "Rester à l'écart",
        sessions: 120,
        exposure: 0.2,
      },
    ],
    importance: [{ feature: "rendement_5j", label: "le rendement sur 5 séances", effect: 0.12 }],
    curves: {
      days: ["2025-11-06", "2026-11-05"],
      agent: [100, 108],
      buyAndHold: [100, 112],
      crossover: [100, 103],
    },
    decisions: [
      decision("2026-11-03", "BUY", true),
      decision("2026-11-04", "HOLD", true),
      decision("2026-11-05", "SELL", false),
    ],
    sources: [
      {
        code: "yahoo",
        name: "Yahoo Finance",
        url: "https://finance.yahoo.com/quote/KO/history/",
        licence: "Cours différés, usage pédagogique",
      },
    ],
    method: "PPO, 40 000 pas",
    explanationMethod: "SHAP (KernelExplainer) sur la confiance dans l'action retenue.",
    disclaimer: "Simulation éducative — pas un conseil en investissement.",
    ...overrides,
  };
}

export function fakeAgentRunSummary(run: AgentRunResponse): AgentRunSummaryResponse {
  return {
    id: run.id,
    symbol: run.symbol,
    algorithm: run.algorithm,
    computedAt: run.computedAt,
    testFirstDay: run.testFirstDay,
    testLastDay: run.testLastDay,
    isSynthetic: run.isSynthetic,
    comparison: run.comparison,
    seed: run.seed,
    trainingSteps: run.trainingSteps,
  };
}
