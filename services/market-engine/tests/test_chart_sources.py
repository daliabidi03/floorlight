"""Les sources citées sous le graphique d'un instrument (EXT-242, A.2 n° 2)."""

from datetime import UTC, date, datetime
from decimal import Decimal

from app.domain.candles import Candle
from app.domain.quote_route import QuoteProvider, QuoteRoute
from app.services.candle_service import ChartCandle
from app.services.chart_sources import cite, last_sessions
from app.services.data_source_repository import DataSource

APPLE = QuoteRoute(QuoteProvider.YAHOO_FINANCE, "AAPL", 15)
DINAR = QuoteRoute(QuoteProvider.BCT, "EUR", None)


def bar(day: date, source: str) -> ChartCandle:
    price = Decimal(100)
    return ChartCandle(
        Candle(
            datetime(day.year, day.month, day.day, 14, 30, tzinfo=UTC),
            price,
            price,
            price,
            price,
            1,
        ),
        source,
    )


def source(code: str, name: str) -> DataSource:
    return DataSource(
        code, name, "MARKET", "https://exemple", "licence", datetime(2026, 11, 4, tzinfo=UTC)
    )


ROWS = [
    source("BCT_RATES", "Banque centrale de Tunisie, cours moyens des devises"),
    source("YAHOO_FINANCE", "Yahoo Finance (graphique journalier)"),
    source("REAL_DELAYED", "Yahoo Finance et Banque centrale de Tunisie (mode Réel différé)"),
]


def test_apple_cites_yahoo_once_with_its_last_session_and_never_the_bct() -> None:
    chart = [bar(date(2026, 11, 3), "YAHOO_FINANCE"), bar(date(2026, 11, 25), "REAL_DELAYED")]
    sessions = last_sessions(chart, APPLE)
    assert sessions == {"YAHOO_FINANCE": date(2026, 11, 25)}

    cited = cite(ROWS, sessions, APPLE)

    assert [(item.name, item.url, item.last_session) for item in cited] == [
        ("Yahoo Finance", "https://finance.yahoo.com/quote/AAPL", date(2026, 11, 25))
    ]


def test_a_dinar_pair_cites_the_central_bank_for_its_delayed_days() -> None:
    chart = [bar(date(2026, 11, 3), "YAHOO_FINANCE"), bar(date(2026, 11, 25), "REAL_DELAYED")]
    cited = cite(ROWS, last_sessions(chart, DINAR), DINAR)
    assert [(item.code, item.last_session) for item in cited] == [
        ("BCT_RATES", date(2026, 11, 25)),
        ("YAHOO_FINANCE", date(2026, 11, 3)),
    ]
