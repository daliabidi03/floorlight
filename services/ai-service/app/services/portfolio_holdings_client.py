"""La composition d'un portefeuille, lue chez core-api avec le jeton de service (ADR-028 D12)."""

from decimal import Decimal
from uuid import UUID

import httpx2

from app.domain.portfolio_recommendation import (
    Holding,
    HoldingsUnavailableError,
    PortfolioHoldings,
    PortfolioNotFoundError,
)

TIMEOUT_SECONDS = 10.0
HOLDINGS_PATH = "/internal/v1/portfolios/{portfolio_id}/holdings"
NOT_FOUND = 404


class PortfolioHoldingsClient:
    def __init__(self, client: httpx2.Client, token: str | None) -> None:
        self.client = client
        self.token = token

    def holdings(self, portfolio_id: UUID, owner_id: UUID) -> PortfolioHoldings:
        headers = {} if self.token is None else {"X-Internal-Token": self.token}
        try:
            response = self.client.get(
                HOLDINGS_PATH.format(portfolio_id=portfolio_id),
                params={"ownerId": str(owner_id)},
                headers=headers,
            )
        except httpx2.HTTPError as error:
            raise HoldingsUnavailableError(type(error).__name__) from error
        if response.status_code == NOT_FOUND:
            raise PortfolioNotFoundError(str(portfolio_id))
        if not response.is_success:
            raise HoldingsUnavailableError(f"HTTP {response.status_code}")
        body = response.json()
        return PortfolioHoldings(
            portfolio_id=UUID(body["portfolioId"]),
            reference_currency=body["referenceCurrency"],
            cash=Decimal(str(body["cash"])),
            holdings=[
                Holding(symbol=item["symbol"], value=Decimal(str(item["value"])))
                for item in body["holdings"]
            ],
            is_valuation_complete=bool(body["isValuationComplete"]),
        )


def create_portfolio_holdings(base_url: str, token: str | None) -> PortfolioHoldingsClient:
    return PortfolioHoldingsClient(httpx2.Client(base_url=base_url, timeout=TIMEOUT_SECONDS), token)
