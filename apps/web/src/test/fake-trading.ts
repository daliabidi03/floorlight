import type {
  OrderPreviewResponse,
  OrderResponse,
  PreTradeCheckResponse,
} from "@/shared/lib/api/generated/core-api";

/** Ordre de test : achat au marché de 10 KO, exécuté, sauf ce qui est précisé. */
export function fakeOrder(overrides: Partial<OrderResponse> = {}): OrderResponse {
  return {
    id: "cccccccc-0000-0000-0000-000000000001",
    portfolioId: "aaaaaaaa-0000-0000-0000-000000000001",
    symbol: "KO",
    side: "BUY",
    orderType: "MARKET",
    quantity: "10",
    filledQuantity: "10",
    remainingQuantity: "0",
    averageFillPrice: "91.44",
    limitPrice: null,
    stopPrice: null,
    isStopTriggered: false,
    timeInForce: "DAY",
    status: "FILLED",
    statusReason: null,
    statusDetail: null,
    source: "MANUAL",
    expiresAt: "2026-10-27T20:00:00Z",
    createdAt: "2026-10-27T14:00:00Z",
    updatedAt: "2026-10-27T14:00:00Z",
    version: 1,
    ...overrides,
  };
}

/** Estimation de test : 10 KO à 91,44 USD dans un portefeuille en dollars. */
export function fakePreview(overrides: Partial<OrderPreviewResponse> = {}): OrderPreviewResponse {
  return {
    quantity: "10",
    price: "91.44",
    notional: "914.4",
    commission: "0.9144",
    spreadCost: "0.2285",
    impactCost: "0.0715",
    waitReason: null,
    sessionClosesAt: "2026-10-27T20:00:00Z",
    referenceCurrency: "USD",
    cash: "100000.00",
    exchangeRate: "1",
    exchangePairs: "",
    exchangeRateSource: "REAL_DELAYED",
    settlement: "914.40",
    fee: "0.91",
    cashAfter: "99084.69",
    ...overrides,
  };
}

/**
 * Feu de risque de test (RSK-01) : 10 Coca-Cola dans un portefeuille de 100 000 USD, feu orange
 * (score 70 : la part de KO passerait au-delà du seuil d'avertissement de 40 %, sous le blocage de 60 %).
 */
export function fakePreTradeCheck(
  overrides: Partial<PreTradeCheckResponse> = {},
): PreTradeCheckResponse {
  return {
    referenceCurrency: "USD",
    score: 70,
    light: "ORANGE",
    isBlocked: false,
    reasons: [
      "Avertissement : KO : 20,0 % → 45,0 % du portefeuille, au-delà du seuil d'avertissement de 40 % : l'ordre passe, il serait bloqué au-delà de 60 %.",
      "Actions : 20,0 % → 45,0 % du portefeuille (avertissement au-delà de 80 %).",
    ],
    usages: [
      {
        kind: "MAX_POSITION_WEIGHT",
        subject: "KO",
        warningThreshold: "0.4000",
        blockingThreshold: "0.6000",
        before: "0.200000",
        after: "0.450000",
        score: 70,
        level: "WARNING",
        isBlocking: false,
      },
      {
        kind: "MAX_ASSET_CLASS_WEIGHT",
        subject: "EQUITY",
        warningThreshold: "0.8000",
        blockingThreshold: null,
        before: "0.200000",
        after: "0.450000",
        score: 34,
        level: "BELOW",
        isBlocking: false,
      },
    ],
    tradeAmount: "914.40",
    exposureBefore: "0.200000",
    exposureAfter: "0.300000",
    varBeforeRatio: "0.004000",
    varAfterRatio: "0.006000",
    varBeforeAmount: "400.00",
    varAfterAmount: "600.00",
    cashShortfall: null,
    diversificationBefore: 5,
    diversificationAfter: 43,
    ...overrides,
  };
}
