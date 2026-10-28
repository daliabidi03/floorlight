import type {
  AllocationResponse,
  PortfolioResponse,
  PortfolioTransactionResponse,
  PositionResponse,
} from "@/shared/lib/api/generated/core-api";

/** Portefeuille de test : 100 000 USD tout en liquidités, sauf ce qui est précisé. */
export function fakePortfolio(overrides: Partial<PortfolioResponse> = {}): PortfolioResponse {
  return {
    id: "aaaaaaaa-0000-0000-0000-000000000001",
    name: "Croissance",
    referenceCurrency: "USD",
    initialCapital: "100000.00",
    cash: "100000.00",
    investedValue: "0.00",
    totalValue: "100000.00",
    profitSinceStart: "0.00",
    isValuationComplete: true,
    openPositionCount: 0,
    createdAt: "2026-10-28T09:00:00Z",
    resetAt: null,
    ...overrides,
  };
}

/** Ligne du journal : le dépôt du capital initial, sauf ce qui est précisé. */
export function fakeJournalLine(
  overrides: Partial<PortfolioTransactionResponse> = {},
): PortfolioTransactionResponse {
  return {
    id: "bbbbbbbb-0000-0000-0000-000000000001",
    kind: "INITIAL_CAPITAL",
    currency: "USD",
    amount: "100000.00",
    cashAfter: "100000.00",
    symbol: null,
    quantity: null,
    price: null,
    priceCurrency: null,
    instrumentAmount: null,
    exchangeRate: null,
    exchangePairs: null,
    exchangeRateSource: null,
    exchangeRateAt: null,
    description: "Capital initial déposé",
    occurredAt: "2026-10-28T09:00:00Z",
    ...overrides,
  };
}

/** Position de test : 10 KO achetées 100 USD, à 112 USD (+12 %), sauf ce qui est précisé. */
export function fakePosition(overrides: Partial<PositionResponse> = {}): PositionResponse {
  return {
    symbol: "KO",
    assetClass: "EQUITY",
    status: "OPEN",
    quantity: "10",
    averagePrice: "100",
    currency: "USD",
    costBasis: "1000.00",
    lastPrice: "112",
    lastPriceAt: "2026-10-28T14:00:00Z",
    lastPriceSource: "REAL_DELAYED",
    marketValue: "1120.00",
    unrealizedPnl: "120.00",
    unrealizedPnlRatio: "0.120000",
    realizedPnl: "0.00",
    closedQuantity: "0",
    averageExitPrice: null,
    openedAt: "2026-10-26T10:00:00Z",
    closedAt: null,
    closeReason: null,
    ...overrides,
  };
}

/** Répartition de test : 68 % de liquidités, 21 % d'actions, 11 % de devises. */
export function fakeAllocation(overrides: Partial<AllocationResponse> = {}): AllocationResponse {
  return {
    totalValue: "10000.00",
    byAssetClass: [
      { key: "CASH", value: "6800.00", share: "0.6800" },
      { key: "EQUITY", value: "2100.00", share: "0.2100" },
      { key: "FOREX", value: "1100.00", share: "0.1100" },
    ],
    byCurrency: [
      { key: "USD", value: "8900.00", share: "0.8900" },
      { key: "EUR", value: "1100.00", share: "0.1100" },
    ],
    isValuationComplete: true,
    ...overrides,
  };
}
