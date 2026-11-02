import type { Page } from "@playwright/test";

import { INTERFACE_PORTFOLIO_ID } from "./interface-portfolios";

/** Ordres et coûts de l'interface seule (API simulée) : données de test, jamais montrées en vrai. */
const INTERFACE_PENDING_ORDER = {
  id: "cccccccc-0000-0000-0000-000000000001",
  portfolioId: INTERFACE_PORTFOLIO_ID,
  symbol: "KO",
  side: "BUY",
  orderType: "LIMIT",
  quantity: "10",
  filledQuantity: "0",
  remainingQuantity: "10",
  averageFillPrice: null,
  limitPrice: "90",
  stopPrice: null,
  isStopTriggered: false,
  timeInForce: "GTC",
  status: "PENDING",
  statusReason: "LIMIT_NOT_REACHED",
  statusDetail: "Le cours n'a pas encore atteint votre limite.",
  source: "MANUAL",
  expiresAt: null,
  createdAt: "2026-10-28T09:00:00Z",
  updatedAt: "2026-10-28T09:00:00Z",
  version: 0,
};

const INTERFACE_PREVIEW = {
  quantity: "10",
  price: "91.44",
  notional: "914.4",
  commission: "0.9144",
  spreadCost: "0.2285",
  impactCost: "0.0715",
  waitReason: null,
  sessionClosesAt: "2026-10-28T20:00:00Z",
  referenceCurrency: "USD",
  cash: "100000.00",
  exchangeRate: "1",
  exchangePairs: "",
  exchangeRateSource: "REAL_DELAYED",
  settlement: "914.40",
  fee: "0.91",
  cashAfter: "99084.69",
};

function executionClass(assetClass: string, spreadBps: string, commissionBps: string) {
  const values = {
    spreadBps,
    commissionBps,
    impactCoefficient: "0.5",
    maxParticipation: "0.05",
    defaultAnnualVolatility: "0.25",
    defaultDailyVolume: "1000000",
  };
  return {
    assetClass,
    ...values,
    // Valeurs par défaut du modèle d'exécution (ADR-022 D11) : ici, celles en vigueur
    defaults: values,
    version: 1,
    updatedAt: "2026-10-28T09:00:00Z",
  };
}

const INTERFACE_EXECUTION_MODEL = {
  modelVersion: "1.0.0",
  assetClasses: [
    executionClass("EQUITY", "5", "10"),
    executionClass("BOND", "4", "5"),
    executionClass("COMMODITY", "5", "5"),
    executionClass("FOREX", "2", "0"),
  ],
};

/** Feu de risque (RSK-01) bloqué : la structure de l'écran, avertissement compris. */
const INTERFACE_PRE_TRADE_CHECK = {
  referenceCurrency: "USD",
  score: 100,
  light: "RED",
  isBlocked: true,
  reasons: [
    "Bloqué : KO : 20,0 % → 65,0 % du portefeuille, au-delà du seuil de blocage de 60 %.",
    "Actions : 20,0 % → 65,0 % du portefeuille (avertissement au-delà de 80 %).",
  ],
  usages: [
    {
      kind: "MAX_POSITION_WEIGHT",
      subject: "KO",
      warningThreshold: "0.4000",
      blockingThreshold: "0.6000",
      before: "0.200000",
      after: "0.650000",
      score: 100,
      level: "BLOCKING",
      isBlocking: true,
    },
  ],
  tradeAmount: "914.40",
  exposureBefore: "0.200000",
  exposureAfter: "0.650000",
  varBeforeRatio: "0.004000",
  varAfterRatio: "0.010000",
  varBeforeAmount: "400.00",
  varAfterAmount: "1000.00",
  cashShortfall: null,
  diversificationBefore: 5,
  diversificationAfter: 9,
};

/** Historique des transactions (TRD-05) : un achat à la main, une vente par un stop-loss. */
const INTERFACE_EXECUTIONS = {
  items: [
    {
      executionId: "e0000000-0000-0000-0000-000000000002",
      orderId: "o0000000-0000-0000-0000-000000000002",
      portfolioId: INTERFACE_PORTFOLIO_ID,
      executedAt: "2026-10-28T15:30:00Z",
      symbol: "KO",
      side: "SELL",
      orderType: "MARKET",
      source: "STOP_LOSS",
      quantity: "5",
      price: "61.2",
      currency: "USD",
      notional: "306",
      commission: "0.31",
    },
    {
      executionId: "e0000000-0000-0000-0000-000000000001",
      orderId: "o0000000-0000-0000-0000-000000000001",
      portfolioId: INTERFACE_PORTFOLIO_ID,
      executedAt: "2026-10-28T14:05:00Z",
      symbol: "AAPL",
      side: "BUY",
      orderType: "LIMIT",
      source: "MANUAL",
      quantity: "10",
      price: "182.35",
      currency: "USD",
      notional: "1823.5",
      commission: "1.82",
    },
  ],
  page: 0,
  size: 25,
  totalCount: 2,
};

/** Réponses simulées des ordres (TRD-01) et des coûts d'exécution (TRD-02). */
export async function mockTrading(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.endsWith("/api/v1/orders"),
    (route) => route.fulfill({ json: [INTERFACE_PENDING_ORDER] }),
  );
  await page.route("**/api/v1/orders/preview", (route) =>
    route.fulfill({ json: INTERFACE_PREVIEW }),
  );
  await page.route("**/api/v1/pre-trade-checks", (route) =>
    route.fulfill({ json: INTERFACE_PRE_TRADE_CHECK }),
  );
  await page.route("**/api/v1/market/execution-parameters", (route) =>
    route.fulfill({ json: INTERFACE_EXECUTION_MODEL }),
  );
  await page.route(
    (url) => url.pathname.endsWith("/api/v1/executions"),
    (route) => route.fulfill({ json: INTERFACE_EXECUTIONS }),
  );
}
