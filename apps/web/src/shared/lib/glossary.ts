import { type GlossaryTermResponse, useGetGlossary } from "./api/generated/core-api";

/**
 * Glossaire central (EXT-08) : les définitions et les exemples chiffrés sont écrits une seule fois,
 * dans core-api (migration V8, GET /api/v1/glossary). L'interface ne connaît que les codes des
 * termes ; un test vérifie qu'ils correspondent exactement à ceux du glossaire.
 */
export const GLOSSARY_CODES = [
  // Marchés et cotations
  "instrument",
  "symbol",
  "asset-class",
  "equity",
  "bond",
  "commodity",
  "currency-pair",
  "exchange",
  "quote-currency",
  "last-price",
  "price-change",
  "previous-close",
  "open-price",
  "day-high",
  "day-low",
  "volume",
  "tick-size",
  "lot-size",
  "trading-session",
  "pre-open",
  "market-closed",
  "sector",
  "candlestick",
  "timeframe",
  "reference-currency",
  // Analyse technique
  "sma",
  "ema",
  "bollinger-bands",
  "rsi",
  "macd",
  "atr",
  // Analyse fondamentale
  "fiscal-year",
  "revenue",
  "net-income",
  "earnings-per-share",
  "dividend-per-share",
  "financial-debt",
  "cash",
  "shareholders-equity",
  "total-assets",
  "annual-growth",
  "price-earnings",
  "dividend-yield",
  "gearing",
  "bank-leverage",
  // Obligations et taux
  "issuer",
  "coupon",
  "coupon-frequency",
  "maturity",
  "par-value",
  "yield-to-maturity",
  "credit-rating",
  "rating-outlook",
  "yield-curve",
  // Macroéconomie
  "central-bank",
  "policy-rate",
  "inflation",
  "unemployment",
  "gdp-growth",
  "percentage-point",
  "rate-differential",
  // Matières premières
  "supply-demand",
  "commodity-unit",
  // Simulation des prix
  "drift",
  "volatility",
  "jump-intensity",
  "jump-mean",
  "jump-volatility",
  "mean-reversion",
  "long-term-price",
  "level-volatility",
  "slope-volatility",
  "curvature-volatility",
  "replay-speed",
  // Données et sources
  "simulated-price",
  "synthetic-history",
  "demo-data",
  "real-delayed",
  "historical-replay",
  "official-statistic",
  "published-accounts",
  "audit-fingerprint",
  "data-mode",
  "historical-data",
  "computed-price",
  // Catalogue élargi (étape B) : indices, calendriers des places, prix de départ
  "stock-index",
  "market-holiday",
  "early-close",
  "lunch-break",
  "reference-price",
  "educational-content",
  // Catalogue de plus de 1 000 instruments (étape D) : identifiants et indices d'une société
  "isin",
  "lei",
  "index-constituent",
  // Portefeuilles (Phase 4)
  "portfolio",
  "initial-capital",
  "available-cash",
  "invested-value",
  "total-value",
  "profit-since-start",
  "portfolio-reset",
  "transaction-journal",
  "exchange-rate",
  "cross-rate",
  // Ordres et exécution (Phase 4)
  "market-order",
  "limit-order",
  "stop-order",
  "stop-limit-order",
  "day-order",
  "good-till-cancelled",
  "pending-order",
  "partial-fill",
  "bid-ask-spread",
  "brokerage-fee",
  "slippage",
  "basis-point",
  "short-selling",
  "average-price",
  "cost-basis",
  "realized-pnl",
  "unrealized-pnl",
  // Protections d'une position (Phase 4)
  "stop-loss",
  "take-profit",
  "trailing-stop",
  // Indicateurs de risque et de performance (Phase 4)
  "historical-simulation",
  "period-return",
  "value-at-risk",
  "expected-shortfall",
  "confidence-level",
  "historical-var",
  "parametric-var",
  "monte-carlo-var",
  "beta",
  "sharpe-ratio",
  "sortino-ratio",
  "max-drawdown",
  "market-exposure",
  "concentration-index",
  "correlation",
  "duration",
  "rate-sensitivity",
  "risk-free-rate",
  "benchmark-index",
  // Limites de risque et feu de risque (Phase 4)
  "risk-limit",
  "risk-light",
  "pre-trade-check",
  "diversification-score",
  // Tableau de bord vitrine et planète des marchés (étape 2)
  "portfolio-day-change",
  "over-the-counter",
  // Séance du tableau de bord : bourse ouverte et instrument négociable (étape C)
  "tradable-now",
  // Stratégies et backtesting (Phase 5, ADR-021)
  "backtest",
  "look-ahead-bias",
  "equity-curve",
  "buy-and-hold",
  "moving-average-crossover",
  "momentum",
  "mean-reversion-strategy",
  "annualized-return",
  // Produits dérivés : leçons sur les options et la couverture (Phase 6, ADR-023)
  "call-option",
  "put-option",
  "strike-price",
  "option-premium",
  "black-scholes",
  "covered-call",
  "straddle",
  "vertical-spread",
  "hedging",
  "pairs-trading",
  // Laboratoire des stratégies avancées (FOR-04, ADR-024)
  "option-greeks",
  "breakeven-price",
  "delta-hedging",
  "hedge-ratio",
  "out-of-sample",
  "z-score",
  "formation-period",
  // Arène (FOR-06, ADR-026)
  "competition-score",
  // IA des marchés : prédiction de tendance et ses explications (Phase 7, ADR-028)
  "trend-prediction",
  "naive-baseline",
  "market-regime",
  "isolation-forest",
  "isolation-depth",
  "asset-risk-score",
  "expected-performance",
  "news-sentiment",
  "rising-theme",
  "risk-parity",
  "mean-variance",
  "risk-share",
  "walk-forward",
  "prediction-interval",
  "interval-coverage",
  "mean-absolute-error",
  "direction-accuracy",
  "shap-value",
  "lime",
  "feature-importance",
  "log-return",
  // Tableau de bord
  "dashboard-briefing",
  "service-availability",
  "data-source-state",
  "active-clients",
  "daily-orders",
  "error-ratio",
  // Agent de trading
  "reinforcement-learning",
  "agent-confidence",
  "data-fingerprint",
  "solvency-ratio",
  "npl-ratio",
  "cost-of-risk",
  "net-margin",
  "participatory-deposits",
  "murabaha",
  "ijara",
] as const;

export type GlossaryCode = (typeof GLOSSARY_CODES)[number];

const KNOWN_CODES: ReadonlySet<string> = new Set(GLOSSARY_CODES);

/** Un code reçu de l'API (mots d'une leçon) est-il un terme que l'interface connaît ? */
export function isGlossaryCode(code: string): code is GlossaryCode {
  return KNOWN_CODES.has(code);
}

export interface GlossaryEntry {
  /** Terme trouvé, ou absent pendant le chargement et si le glossaire est injoignable. */
  term: GlossaryTermResponse | undefined;
  isLoading: boolean;
  isError: boolean;
}

/** Un terme du glossaire. Le glossaire est lu une seule fois et gardé tant que la page reste ouverte. */
export function useGlossaryTerm(code: GlossaryCode): GlossaryEntry {
  const glossary = useGetGlossary({ query: { staleTime: Infinity, gcTime: Infinity } });
  const terms = glossary.data?.status === 200 ? glossary.data.data.terms : [];
  return {
    term: terms.find((candidate) => candidate.code === code),
    isLoading: glossary.isPending,
    isError: glossary.isError,
  };
}
