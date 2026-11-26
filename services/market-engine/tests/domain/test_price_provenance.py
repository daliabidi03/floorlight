"""Nature de chaque valeur affichée et raison d'un instrument simulé (EXT-58)."""

from dataclasses import replace
from decimal import Decimal

from app.domain.instrument import AssetClass, Instrument
from app.domain.price_provenance import (
    DEFAULT_NO_SOURCE_REASON,
    PriceNature,
    nature_of,
    simulated_reason,
)
from app.domain.quote import DataSource
from app.domain.quote_route import QuoteProvider, QuoteRoute

SFBT = Instrument(
    symbol="SFBT",
    name="SFBT",
    asset_class=AssetClass.EQUITY,
    market_code="BVMT",
    currency="TND",
    tick_size=Decimal("0.01"),
    lot_size=Decimal(1),
    description="Brasseries de Tunisie",
)


def test_a_tunis_equity_says_why_it_has_no_real_price() -> None:
    reason = simulated_reason(SFBT)

    assert reason is not None
    assert "Bourse de Tunis" in reason
    # La raison elle-même, plus la référence interne qui la remplaçait à l'écran (EXT-241, V-35)
    assert "aucune source gratuite et autorisée" in reason


def test_a_tunisian_treasury_bond_names_the_missing_official_curve() -> None:
    bta = replace(SFBT, symbol="TN-2030", asset_class=AssetClass.BOND, market_code="BONDS_TND")

    reason = simulated_reason(bta)

    assert reason is not None
    assert "courbe de taux officielle" in reason


def test_an_instrument_with_a_provider_has_no_reason_and_another_place_gets_the_default() -> None:
    routed = replace(SFBT, quote_route=QuoteRoute(QuoteProvider.YAHOO_FINANCE, "SFBT.TN"))

    assert simulated_reason(routed) is None
    assert simulated_reason(replace(SFBT, market_code="ELSEWHERE")) == DEFAULT_NO_SOURCE_REASON


def test_each_published_source_has_its_nature() -> None:
    assert nature_of(DataSource.REAL_DELAYED, QuoteProvider.BCT) is PriceNature.OFFICIAL
    assert nature_of(DataSource.REAL_DELAYED, QuoteProvider.YAHOO_FINANCE) is PriceNature.DELAYED
    assert nature_of(DataSource.COMPUTED_FROM_CURVE, QuoteProvider.OFFICIAL_CURVE) is (
        PriceNature.COMPUTED
    )
    assert nature_of(DataSource.SIMULATED, None) is PriceNature.SIMULATED
    assert nature_of(DataSource.HISTORICAL_REPLAY, None) is PriceNature.SIMULATED
