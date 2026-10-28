import type { OrderPreviewResponse, OrderResponse } from "@/shared/lib/api/generated/core-api";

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
