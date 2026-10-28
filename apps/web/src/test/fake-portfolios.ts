import type {
  PortfolioResponse,
  PortfolioTransactionResponse,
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
