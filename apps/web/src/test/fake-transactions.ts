import type { ExecutionHistoryItemResponse } from "@/shared/lib/api/generated/core-api";

/** Un achat de 10 Apple à 182,35 USD, passé à la main dans le portefeuille « p-1 » (TRD-05). */
export function fakeExecution(
  overrides: Partial<ExecutionHistoryItemResponse> = {},
): ExecutionHistoryItemResponse {
  return {
    executionId: "e0000000-0000-0000-0000-000000000001",
    orderId: "o0000000-0000-0000-0000-000000000001",
    portfolioId: "p-1",
    executedAt: "2026-10-28T14:05:00Z",
    symbol: "AAPL",
    side: "BUY",
    orderType: "MARKET",
    source: "MANUAL",
    quantity: "10",
    price: "182.35",
    currency: "USD",
    notional: "1823.5",
    commission: "1.82",
    priceSource: "REAL_DELAYED",
    priceMode: "REAL_DELAYED",
    priceQuotedAt: "2026-10-28T14:04:58Z",
    referencePrice: "182.2",
    spreadCost: "0.9",
    impactCost: "0.12",
    ...overrides,
  };
}
