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
}
