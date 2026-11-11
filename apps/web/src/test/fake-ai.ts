import type {
  AiGuideResponse,
  AssetScoreModelResponse,
  AssetScoreResponse,
  InstrumentSentimentResponse,
  JobResponse,
  MarketSentimentResponse,
  PortfolioRecommendationResponse,
  MarketSignalsResponse,
  PredictionAnalysisResponse,
  SentimentThemesResponse,
  TrendModelResponse,
  TrendPredictionResponse,
} from "@/shared/lib/api/generated/ai-service";

/** Une version de KO : XGBoost retenu, qui bat la référence ; données réelles de Yahoo Finance. */
export function fakeTrendModel(overrides: Partial<TrendModelResponse> = {}): TrendModelResponse {
  return {
    id: "m1",
    symbol: "KO",
    version: 1,
    isActive: true,
    chosenAlgorithm: "XGBOOST",
    chosenLabel: "XGBoost",
    scores: [
      {
        algorithm: "NAIVE",
        label: "Référence naïve (tendance moyenne)",
        meanAbsoluteError: 0.021,
        directionAccuracy: 0.51,
        intervalCoverage: 0.79,
        predictions: 945,
        isBaseline: true,
        beatsBaseline: false,
      },
      {
        algorithm: "ARIMA",
        label: "ARIMA(1,0,0)",
        meanAbsoluteError: 0.0212,
        directionAccuracy: 0.5,
        intervalCoverage: 0.78,
        predictions: 945,
        isBaseline: false,
        beatsBaseline: false,
      },
      {
        algorithm: "XGBOOST",
        label: "XGBoost",
        meanAbsoluteError: 0.0192,
        directionAccuracy: 0.56,
        intervalCoverage: 0.81,
        predictions: 945,
        isBaseline: false,
        beatsBaseline: true,
      },
      {
        algorithm: "LSTM",
        label: "LSTM",
        meanAbsoluteError: 0.0215,
        directionAccuracy: 0.52,
        intervalCoverage: 0.77,
        predictions: 945,
        isBaseline: false,
        beatsBaseline: false,
      },
    ],
    globalImportance: [
      {
        feature: "volatilite_20j",
        label: "La volatilité des 20 dernières séances",
        importance: 0.004,
      },
      { feature: "rendement_5j", label: "Le rendement des 5 dernières séances", importance: 0.002 },
      { feature: "rsi_14", label: "Le RSI sur 14 séances", importance: 0.001 },
    ],
    dataSources: [
      {
        code: "YAHOO_FINANCE",
        name: "Yahoo Finance",
        url: "https://finance.yahoo.com",
        licence: "Usage personnel et pédagogique, non commercial",
        retrievedAt: "2026-11-01T08:00:00Z",
      },
    ],
    hasSyntheticDays: false,
    firstDay: "2021-11-03",
    lastDay: "2026-11-02",
    firstTestDay: "2022-11-14",
    lastTestDay: "2026-10-26",
    seed: 20261103,
    mlflowRunId: "0a1b2c3d4e5f",
    trainedAt: "2026-11-03T09:00:00Z",
    ...overrides,
  };
}

/** Une hausse prévue de KO, expliquée : le rendement des 5 séances pousse vers le haut. */
export function fakeTrendPrediction(
  overrides: Partial<TrendPredictionResponse> = {},
): TrendPredictionResponse {
  return {
    symbol: "KO",
    lastDay: "2026-11-02",
    lastClose: "70.85",
    currency: "USD",
    horizonSessions: 5,
    direction: "UP",
    expectedChange: 0.012,
    lowerChange: -0.021,
    upperChange: 0.035,
    intervalLevel: 0.8,
    expectedPrice: "71.700200",
    baselineChange: 0.002,
    model: fakeTrendModel(),
    explanation: {
      method: "SHAP exact sur les arbres (TreeExplainer), LIME en complément",
      outputLabel: "Rendement logarithmique prévu sur 5 séances",
      baseValue: 0.002,
      prediction: 0.0119,
      contributions: [
        {
          feature: "rendement_5j",
          label: "Le rendement des 5 dernières séances",
          value: 0.018,
          unit: "PERCENT",
          contribution: 0.0081,
        },
        {
          feature: "rsi_14",
          label: "Le RSI sur 14 séances",
          value: 61.4,
          unit: "INDEX",
          contribution: 0.0025,
        },
        {
          feature: "volatilite_20j",
          label: "La volatilité des 20 dernières séances",
          value: 0.011,
          unit: "RATE",
          contribution: -0.0007,
        },
      ],
      globalImportance: [
        {
          feature: "volatilite_20j",
          label: "La volatilité des 20 dernières séances",
          importance: 0.004,
        },
        {
          feature: "rendement_5j",
          label: "Le rendement des 5 dernières séances",
          importance: 0.002,
        },
        { feature: "rsi_14", label: "Le RSI sur 14 séances", importance: 0.001 },
      ],
      limeWeights: [
        { feature: "rendement_5j", label: "Le rendement des 5 dernières séances", weight: 0.006 },
        { feature: "rsi_14", label: "Le RSI sur 14 séances", weight: 0.001 },
      ],
      sentence:
        "Le rendement des 5 dernières séances tire la prévision vers le haut ; le RSI sur 14 séances la tire aussi vers le haut.",
    },
    hasSyntheticDays: false,
    computedAt: "2026-11-03T10:00:00Z",
    disclaimer: "Simulation éducative — pas un conseil en investissement.",
    ...overrides,
  };
}

export function fakePredictionAnalysis(
  overrides: Partial<PredictionAnalysisResponse> = {},
): PredictionAnalysisResponse {
  return {
    id: "a1",
    symbol: "KO",
    createdAt: "2026-11-03T10:05:00Z",
    prediction: fakeTrendPrediction(),
    ...overrides,
  };
}

export function fakeAiJob(overrides: Partial<JobResponse> = {}): JobResponse {
  return {
    jobId: "j1",
    kind: "trend_training",
    status: "RUNNING",
    progress: 40,
    message: "Validation walk-forward : XGBoost, bloc 25 sur 60",
    resultId: null,
    error: null,
    createdAt: "2026-11-03T10:00:00Z",
    startedAt: "2026-11-03T10:00:01Z",
    finishedAt: null,
    ...overrides,
  };
}

/** Signaux d'un instrument : un krach vu par les deux détecteurs, une séance vue par la forêt. */
export function fakeMarketSignals(
  overrides: Partial<MarketSignalsResponse> = {},
): MarketSignalsResponse {
  return {
    symbol: "AIR",
    lastDay: "2026-10-26",
    regime: {
      code: "AGITATED_FALL",
      label: "Baisse agitée",
      sentence:
        "Le cours est sous sa moyenne des 50 séances, et sa volatilité dépasse nettement sa normale de l'année.",
      since: "2026-10-01",
      sessions: 18,
      trendGap: -0.043,
      volatilityRatio: 1.62,
    },
    regimePeriods: [
      {
        code: "CALM_RISE",
        label: "Hausse calme",
        firstDay: "2026-06-01",
        lastDay: "2026-09-30",
        sessions: 86,
      },
      {
        code: "AGITATED_FALL",
        label: "Baisse agitée",
        firstDay: "2026-10-01",
        lastDay: "2026-10-26",
        sessions: 18,
      },
    ],
    anomalies: [
      {
        day: "2026-10-12",
        change: -0.081,
        zScore: -4.4,
        detectors: ["ZSCORE", "ISOLATION_FOREST"],
        forestScore: 0.12,
        baseValue: 10.5,
        contributions: [
          {
            feature: "rendement_1j",
            label: "Le rendement de la dernière séance",
            value: -0.084,
            unit: "PERCENT",
            contribution: -2.1,
          },
          {
            feature: "volume_relatif_20j",
            label: "Le volume par rapport aux 20 dernières séances",
            value: 3.4,
            unit: "MULTIPLE",
            contribution: -1.2,
          },
        ],
        limeWeights: [],
        sentence:
          "Ce qui rend cette séance inhabituelle : le rendement de la dernière séance, puis le volume par rapport aux 20 dernières séances.",
      },
      {
        day: "2026-08-03",
        change: 0.035,
        zScore: 3.2,
        detectors: ["ZSCORE"],
        limeWeights: [],
        forestScore: null,
        baseValue: null,
        contributions: [],
        sentence:
          "Le rendement de la séance sort de 3 écarts types de sa moyenne des 60 séances précédentes.",
      },
    ],
    comparison: {
      testedSessions: 440,
      firstTestedDay: "2025-02-03",
      zscoreAnomalies: 2,
      forestAnomalies: 1,
      commonAnomalies: 1,
    },
    method:
      "Z-score sur les 60 séances précédentes (référence simple) et Isolation Forest réentraînée chaque trimestre sur le seul passé, expliquée par SHAP (TreeExplainer)",
    dataSources: [
      {
        code: "YAHOO_FINANCE",
        name: "Yahoo Finance",
        url: "https://finance.yahoo.com",
        licence: "Usage personnel",
        retrievedAt: "2026-10-26T18:00:00Z",
      },
    ],
    hasSyntheticDays: false,
    computedAt: "2026-10-27T09:00:00Z",
    disclaimer: "Simulation éducative — pas un conseil en investissement.",
    ...overrides,
  };
}

/** Une version du score des actifs : le risque bat sa référence, le rendement non. */
export function fakeAssetScoreModel(
  overrides: Partial<AssetScoreModelResponse> = {},
): AssetScoreModelResponse {
  return {
    id: "a1",
    version: 1,
    isActive: true,
    scores: {
      riskError: 0.062,
      riskBaselineError: 0.071,
      riskBeatsBaseline: true,
      returnError: 0.055,
      returnBaselineError: 0.054,
      returnBeatsBaseline: false,
      directionAccuracy: 0.53,
      predictions: 12_400,
    },
    riskImportance: [
      {
        feature: "volatilite_20j",
        label: "La volatilité des 20 dernières séances",
        importance: 0.09,
      },
    ],
    returnImportance: [
      {
        feature: "rendement_20j",
        label: "Le rendement des 20 dernières séances",
        importance: 0.01,
      },
    ],
    symbols: ["KO", "AAPL", "GC"],
    dataSources: [
      {
        code: "YAHOO_FINANCE",
        name: "Yahoo Finance",
        url: "https://finance.yahoo.com",
        licence: "Usage personnel",
        retrievedAt: "2026-10-26T18:00:00Z",
      },
    ],
    hasSyntheticDays: false,
    firstDay: "2021-11-01",
    lastDay: "2026-10-26",
    firstTestDay: "2024-01-15",
    lastTestDay: "2026-09-28",
    seed: 20261105,
    mlflowRunId: "run-a1",
    trainedAt: "2026-10-27T08:00:00Z",
    ...overrides,
  };
}

export function fakeAssetScore(overrides: Partial<AssetScoreResponse> = {}): AssetScoreResponse {
  const explanation = {
    baseValue: 0.2,
    prediction: 0.23,
    contributions: [
      {
        feature: "volatilite_20j",
        label: "La volatilité des 20 dernières séances",
        value: 0.014,
        unit: "RATE" as const,
        contribution: 0.03,
      },
    ],
    globalImportance: [
      {
        feature: "volatilite_20j",
        label: "La volatilité des 20 dernières séances",
        importance: 0.09,
      },
    ],
  };
  return {
    symbol: "AIR",
    lastDay: "2026-10-26",
    horizonSessions: 20,
    riskScore: 72,
    performanceScore: 41,
    expectedVolatility: 0.23,
    currentVolatility: 0.21,
    expectedChange: 0.012,
    lowerChange: -0.06,
    upperChange: 0.08,
    intervalLevel: 0.8,
    riskExplanation: {
      ...explanation,
      outputLabel: "Volatilité annualisée attendue",
      limeWeights: [],
      sentence: "La volatilité des 20 dernières séances tire la prévision vers le haut.",
    },
    performanceExplanation: {
      ...explanation,
      outputLabel: "Rendement logarithmique attendu sur 20 séances",
      limeWeights: [],
      sentence: "Le rendement des 20 dernières séances tire la prévision vers le bas.",
    },
    method: "SHAP exact sur les arbres (TreeExplainer), sur le modèle commun appris sur le panier",
    isInBasket: true,
    model: fakeAssetScoreModel(),
    hasSyntheticDays: false,
    computedAt: "2026-10-27T09:00:00Z",
    disclaimer: "Simulation éducative — pas un conseil en investissement.",
    ...overrides,
  };
}

const FAKE_SENTIMENT_CREDIT =
  "FinBERT (ProsusAI, CC BY-NC-SA 4.0, usage non commercial) ; Financial PhraseBank v1.0, traduit de l'anglais vers le français par traduction automatique";

export function fakeInstrumentSentiment(
  overrides: Partial<InstrumentSentimentResponse> = {},
): InstrumentSentimentResponse {
  return {
    symbol: "AIR",
    days: [
      {
        day: "2026-10-20",
        score: 0.4,
        rollingScore: 0.4,
        articles: 2,
        positive: 1,
        neutral: 1,
        negative: 0,
      },
      {
        day: "2026-10-21",
        score: -0.2,
        rollingScore: 0.2,
        articles: 1,
        positive: 0,
        neutral: 0,
        negative: 1,
      },
    ],
    latest: [
      {
        articleId: 1,
        title: "Airbus raises its delivery target",
        link: "https://exemple.test/1",
        publisher: "Yahoo Finance",
        publishedAt: "2026-10-21T08:00:00Z",
        language: "en",
        label: "positive",
        score: 0.82,
      },
    ],
    analysedSince: "2026-07-29",
    method:
      "FinBERT pour les titres en anglais ; en français, un classifieur appris sur Financial PhraseBank traduit automatiquement. Seuls les titres sont analysés, jamais l'article",
    credit: FAKE_SENTIMENT_CREDIT,
    disclaimer: "Simulation éducative — pas un conseil en investissement.",
    ...overrides,
  };
}

export function fakeMarketSentiment(
  overrides: Partial<MarketSentimentResponse> = {},
): MarketSentimentResponse {
  return {
    days: fakeInstrumentSentiment().days,
    analysedSince: "2026-07-29",
    method: "FinBERT pour les titres en anglais",
    credit: FAKE_SENTIMENT_CREDIT,
    disclaimer: "Simulation éducative — pas un conseil en investissement.",
    ...overrides,
  };
}

export function fakeSentimentThemes(
  overrides: Partial<SentimentThemesResponse> = {},
): SentimentThemesResponse {
  return {
    themes: [
      { word: "inflation", recentArticles: 12, previousArticles: 8, lift: 6.2, meanScore: -0.31 },
    ],
    recentArticles: 240,
    previousArticles: 910,
    firstRecentDay: "2026-10-20",
    method: "Mots des titres de 7 jours, comparés aux 4 semaines d'avant",
    ...overrides,
  };
}

export function fakeRecommendation(
  overrides: Partial<PortfolioRecommendationResponse> = {},
): PortfolioRecommendationResponse {
  const line = {
    symbol: "CALM",
    currentWeight: 0.3,
    targetWeight: 0.72,
    currentRiskShare: 0.05,
    targetRiskShare: 0.5,
    expectedReturn: 0.02,
    sentence: "CALM pèse 30 % du capital et 5 % du risque : sa part monte à 72 %.",
  };
  return {
    id: "c0c0c0c0-0000-0000-0000-000000000001",
    portfolioId: "a1a1a1a1-0000-0000-0000-000000000001",
    referenceCurrency: "USD",
    investedValue: "10000.00",
    isValuationComplete: true,
    current: {
      method: "CURRENT",
      label: "Répartition actuelle",
      expectedReturn: 0.06,
      volatility: 0.18,
    },
    equalWeight: {
      method: "EQUAL_WEIGHT",
      label: "Parts égales (référence)",
      expectedReturn: 0.05,
      volatility: 0.14,
    },
    proposals: [
      {
        allocation: {
          method: "RISK_PARITY",
          label: "Parité de risque",
          expectedReturn: 0.04,
          volatility: 0.11,
        },
        description: "Chaque ligne apporte le même risque.",
        lines: [line],
        riskChange: {
          sentence: "Le risque baisse de 7,0 points, surtout grâce à KO.",
          method: "Décomposition d'Euler, exacte.",
          lines: [{ symbol: line.symbol, contribution: -0.07 }],
        },
      },
      {
        allocation: {
          method: "MARKOWITZ_ML",
          label: "Markowitz, rendements du modèle",
          expectedReturn: 0.07,
          volatility: 0.15,
        },
        description: "Le meilleur rendement attendu, moins le coût de son risque.",
        lines: [{ ...line, targetWeight: 0.4 }],
        riskChange: {
          sentence: "Le risque baisse de 3,0 points, surtout grâce à KO.",
          method: "Décomposition d'Euler, exacte.",
          lines: [{ symbol: line.symbol, contribution: -0.03 }],
        },
      },
    ],
    pastResults: [
      {
        method: "CURRENT",
        label: "Répartition actuelle",
        totalReturn: 0.12,
        annualVolatility: 0.18,
        maxDrawdown: 0.2,
      },
      {
        method: "RISK_PARITY",
        label: "Parité de risque",
        totalReturn: 0.08,
        annualVolatility: 0.1,
        maxDrawdown: 0.09,
      },
    ],
    pastSessions: 252,
    firstDay: "2024-11-05",
    lastDay: "2026-11-04",
    returnModelVersion: 3,
    returnModelBeatsBaseline: false,
    hasSyntheticDays: false,
    computedAt: "2026-11-05T08:00:00Z",
    methodNote: "Covariance sur un an de rendements quotidiens",
    disclaimer: "Simulation éducative — pas un conseil en investissement.",
    ...overrides,
  };
}

/** Le guide de l'IA réduit à l'essentiel, comme ai-service le donne (EXT-73). */
export function fakeAiGuide(): AiGuideResponse {
  return {
    questions: [
      { question: "Quelle IA ?", answer: "Cinq modèles de prévision, appris par ai-service." },
      { question: "Que prévoit-elle ?", answer: "La variation des 5 prochaines séances." },
    ],
    trendSteps: [
      { title: "Les cotations et les variables", text: "1260 séances, 8 variables par jour." },
      { title: "Cinq modèles", text: "Chacun prévoit le rendement des 5 séances suivantes." },
      { title: "La validation walk-forward", text: "252 séances pour apprendre, puis 63." },
      { title: "Le modèle retenu, et sa prévision", text: "La plus petite erreur moyenne." },
    ],
    models: [
      {
        code: "NAIVE",
        label: "Référence naïve (tendance moyenne)",
        family: "Référence",
        built: "La moyenne des rendements à 5 séances.",
        trained: "Recalculée au début de chaque bloc de 63 séances.",
        used: "Jamais affichée comme prévision : c'est la mesure à battre.",
        explained: "Sans variable, elle n'a rien à expliquer.",
      },
      {
        code: "LSTM",
        label: "LSTM",
        family: "Réseau de neurones",
        built: "PyTorch : une couche LSTM de 16 unités ; il lit 20 séances de variables.",
        trained: "20 passages sur les données (époques), par lots de 64.",
        used: "Retenu s'il a la plus petite erreur moyenne des modèles appris.",
        explained: "SHAP générique (KernelExplainer) sur le dernier jour, LIME en complément.",
      },
    ],
    signals: [
      {
        code: "Z_SCORE",
        title: "Z-score",
        glossaryCode: "z-score",
        method: "z = (rendement du jour − moyenne des 60 rendements précédents) ÷ leur écart type.",
        meaning: "Sous une loi normale, 3 écarts types n'arrivent que 0,27 % du temps.",
        standard: "Règle des trois sigmas (F-AI-07).",
        example: "Rendement +5 %, moyenne 0 %, écart type 1 % : z = 5.",
        thresholds: [
          { label: "Rendements de référence", value: 60, unit: "SESSIONS" },
          { label: "Signalée au-delà de", value: 3, unit: "STANDARD_DEVIATIONS" },
        ],
      },
    ],
    agent: {
      questions: [
        { question: "Quelle IA ?", answer: "Un agent d'apprentissage par renforcement." },
        { question: "Où tourne-t-elle ?", answer: "Dans ai-service, par son worker ai-jobs." },
      ],
      steps: [
        { title: "Observer", text: "Les variables du jour et la position." },
        { title: "Décider", text: "Conserver, acheter ou vendre." },
      ],
      algorithms: [
        {
          code: "PPO",
          family: "Optimisation de politique (Proximal Policy Optimization)",
          learns: "La probabilité de chaque action selon ce qu'il observe.",
          settings: "Réseau de 2 couches de 32 neurones, 40 000 pas.",
        },
      ],
    },
  };
}
