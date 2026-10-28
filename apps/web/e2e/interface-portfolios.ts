import type { Page } from "@playwright/test";

/** Portefeuille de l'interface seule (API simulée) : données de test, jamais montrées en vrai. */
export const INTERFACE_PORTFOLIO_ID = "aaaaaaaa-0000-0000-0000-000000000001";

const INTERFACE_PORTFOLIO = {
  id: INTERFACE_PORTFOLIO_ID,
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
};

const INTERFACE_JOURNAL = [
  {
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
  },
];

const INTERFACE_POSITION = {
  symbol: "KO",
  assetClass: "EQUITY",
  status: "OPEN",
  quantity: "10",
  averagePrice: "90",
  currency: "USD",
  costBasis: "900.90",
  lastPrice: "91.41",
  lastPriceAt: "2026-10-28T14:00:00Z",
  lastPriceSource: "REAL_DELAYED",
  marketValue: "914.10",
  unrealizedPnl: "13.20",
  unrealizedPnlRatio: "0.014652",
  realizedPnl: "0.00",
  closedQuantity: "0",
  averageExitPrice: null,
  openedAt: "2026-10-27T14:00:00Z",
  closedAt: null,
  closeReason: null,
};

const INTERFACE_ALLOCATION = {
  totalValue: "100000.00",
  byAssetClass: [
    { key: "CASH", value: "99085.90", share: "0.9909" },
    { key: "EQUITY", value: "914.10", share: "0.0091" },
  ],
  byCurrency: [{ key: "USD", value: "100000.00", share: "1.0000" }],
  isValuationComplete: true,
};

/** Réponses simulées des portefeuilles (TRD-04) pour vérifier la structure des écrans. */
export async function mockPortfolios(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.endsWith("/api/v1/portfolios"),
    (route) => route.fulfill({ json: [INTERFACE_PORTFOLIO] }),
  );
  await page.route(`**/api/v1/portfolios/${INTERFACE_PORTFOLIO_ID}`, (route) =>
    route.fulfill({ json: INTERFACE_PORTFOLIO }),
  );
  await page.route(`**/api/v1/portfolios/${INTERFACE_PORTFOLIO_ID}/transactions`, (route) =>
    route.fulfill({ json: INTERFACE_JOURNAL }),
  );
  await page.route(
    (url) => url.pathname.endsWith(`/api/v1/portfolios/${INTERFACE_PORTFOLIO_ID}/positions`),
    (route) =>
      route.fulfill({
        json:
          new URL(route.request().url()).searchParams.get("status") === "CLOSED"
            ? []
            : [INTERFACE_POSITION],
      }),
  );
  await page.route(`**/api/v1/portfolios/${INTERFACE_PORTFOLIO_ID}/allocation`, (route) =>
    route.fulfill({ json: INTERFACE_ALLOCATION }),
  );
}
