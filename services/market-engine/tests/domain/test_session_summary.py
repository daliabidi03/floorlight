"""La séance en deux nombres (étape C) : places ouvertes, instruments négociables maintenant."""

from datetime import UTC, datetime
from decimal import Decimal

from app.domain.instrument import AssetClass, Instrument, Market
from app.domain.session_summary import summarize_session
from tests.domain.test_trading_session import EURONEXT_PARIS, NYSE

# Mardi 27/10/2026 18:00 UTC : Paris (UTC+1) est fermé depuis 17:30, New York (UTC-4) est ouvert
EVENING = datetime(2026, 10, 27, 18, tzinfo=UTC)
MARKETS = [
    Market("NYSE", "New York Stock Exchange", NYSE),
    Market("PAR", "Euronext Paris", EURONEXT_PARIS),
]


def instrument(symbol: str, market: str, asset_class: AssetClass = AssetClass.EQUITY) -> Instrument:
    return Instrument(
        symbol=symbol,
        name=symbol,
        asset_class=asset_class,
        market_code=market,
        currency="USD",
        tick_size=Decimal("0.01"),
        lot_size=Decimal(1),
        description="",
    )


INSTRUMENTS = [
    instrument("KO", "NYSE"),
    instrument("IBM", "NYSE"),
    instrument("SPX", "NYSE", AssetClass.INDEX),
    instrument("AIR", "PAR"),
]


def test_only_instruments_of_an_open_place_are_tradable_now_and_an_index_never() -> None:
    summary = summarize_session(MARKETS, INSTRUMENTS, EVENING, is_schedule_enforced=True)

    # 1 place ouverte sur 2 ; KO et IBM se négocient, AIR attend Paris, l'indice se suit seulement
    assert (summary.open_places, summary.total_places) == (1, 2)
    assert (summary.tradable_now, summary.tradable_total) == (2, 3)


def test_with_hours_ignored_every_tradable_instrument_is_tradable_now() -> None:
    summary = summarize_session(MARKETS, INSTRUMENTS, EVENING, is_schedule_enforced=False)

    # Les places gardent leur état réel ; les ordres, eux, s'exécutent à toute heure
    assert (summary.open_places, summary.tradable_now, summary.tradable_total) == (1, 3, 3)
    assert summary.is_schedule_enforced is False
