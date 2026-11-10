"""Audit de la provenance des prix (EXT-58), sur un petit catalogue compté à la main."""

from dataclasses import replace
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from app.commands.audit_prices import provider_states
from app.domain.instrument import AssetClass, Instrument
from app.domain.price_provenance import PriceNature
from app.domain.provider_health import FallbackReason
from app.domain.quote import DataSource, Quote, SessionStatistics
from app.domain.quote_route import QuoteProvider, QuoteRoute
from app.services.price_provenance_audit import (
    NO_QUOTE,
    ProviderState,
    build_audit,
    render_audit,
)

NOW = datetime(2026, 11, 10, 15, 0, tzinfo=UTC)
YAHOO = QuoteProvider.YAHOO_FINANCE
BASE = Instrument(
    symbol="KO",
    name="Coca-Cola",
    asset_class=AssetClass.EQUITY,
    market_code="NYSE",
    currency="USD",
    tick_size=Decimal("0.01"),
    lot_size=Decimal(1),
    description="",
    quote_route=QuoteRoute(YAHOO, "KO"),
)
KO = BASE
KVUE = replace(BASE, symbol="KVUE", name="Kenvue", quote_route=QuoteRoute(YAHOO, "KVUE"))
ZZZ = replace(BASE, symbol="ZZZ", name="Inconnu", quote_route=QuoteRoute(YAHOO, "ZZZ"))
USDTND = replace(
    BASE,
    symbol="USDTND",
    name="Dollar / Dinar",
    asset_class=AssetClass.FOREX,
    market_code="FOREX",
    quote_route=QuoteRoute(QuoteProvider.BCT, "USD"),
)
SFBT = replace(BASE, symbol="SFBT", name="SFBT", market_code="BVMT", quote_route=None)
MARKETS = {"NYSE": "New York Stock Exchange", "FOREX": "Forex", "BVMT": "Bourse de Tunis"}


def quote(symbol: str, source: DataSource, quoted_at: datetime) -> Quote:
    price = Decimal("10")
    session = SessionStatistics(price, price, price, price, 0)
    return Quote(symbol, price, session, 1, NOW, source, quoted_at)


QUOTES = {
    "KO": quote("KO", DataSource.REAL_DELAYED, NOW - timedelta(minutes=20)),
    # Dernier vrai cours du 30/10/2026 : signalé comme ancien
    "KVUE": quote("KVUE", DataSource.REAL_DELAYED, datetime(2026, 10, 30, 20, 0, tzinfo=UTC)),
    "ZZZ": quote("ZZZ", DataSource.SIMULATED, NOW),
    "USDTND": quote("USDTND", DataSource.REAL_DELAYED, NOW - timedelta(days=1)),
    "SFBT": quote("SFBT", DataSource.SIMULATED, NOW),
}
PROVIDERS = {
    YAHOO: ProviderState(None, frozenset({"ZZZ"})),
    QuoteProvider.BCT: ProviderState(None, frozenset()),
}


def audit_of(quotes: dict[str, Quote]) -> str:
    return render_audit(
        build_audit([KO, KVUE, ZZZ, USDTND, SFBT], quotes, PROVIDERS, MARKETS, "Réel différé", NOW)
    )


def test_each_instrument_gets_its_nature_and_each_simulated_one_its_exact_reason() -> None:
    audit = build_audit([KO, KVUE, ZZZ, USDTND, SFBT], QUOTES, PROVIDERS, MARKETS, "x", NOW)
    natures = {line.instrument.symbol: line.nature for line in audit.lines}
    reasons = {line.instrument.symbol: line.reason for line in audit.lines}

    assert natures == {
        "KO": PriceNature.DELAYED,
        "KVUE": PriceNature.DELAYED,
        "ZZZ": PriceNature.SIMULATED,
        "USDTND": PriceNature.OFFICIAL,
        "SFBT": PriceNature.SIMULATED,
    }
    assert reasons["KO"] is None
    assert reasons["ZZZ"] == (
        "Symbole inconnu de Yahoo Finance (ZZZ, HTTP 404) : à corriger au catalogue."
    )
    assert reasons["SFBT"] is not None
    assert "Bourse de Tunis" in reasons["SFBT"]
    # 3 réels sur 5, compté à la main
    assert audit.real_share() == 0.6


def test_the_report_counts_by_class_and_place_and_lists_old_real_prices() -> None:
    report = audit_of(QUOTES)

    assert "5 instruments actifs, **60,0 % de valeurs réelles**" in report
    # Tous : 1 officielle, 2 différées, 0 calculée, 2 simulées, 0 sans cours
    assert "| Tous | 5 | 1 | 2 | 0 | 2 | 0 |" in report
    assert "| Actions | 4 | 0 | 2 | 0 | 2 | 0 |" in report
    assert "| New York Stock Exchange | 3 | 0 | 2 | 0 | 1 | 0 |" in report
    assert "| Bourse de Tunis | 1 | 0 | 0 | 0 | 1 | 0 |" in report
    assert "| KVUE — Kenvue | Différée | 30/10/2026 20:00 UTC |" in report
    # Le cours de la BCT d'hier n'est pas ancien
    assert "USDTND — Dollar / Dinar | Officielle" not in report


def test_an_instrument_without_any_quote_is_counted_apart_with_its_reason() -> None:
    quotes = {symbol: value for symbol, value in QUOTES.items() if symbol != "KO"}

    report = audit_of(quotes)

    assert "| Tous | 5 | 1 | 1 | 0 | 2 | 1 |" in report
    assert "| KO — Coca-Cola | Actions | New York Stock Exchange | En attente du premier vrai " in (
        report
    )
    assert NO_QUOTE in report


def test_a_silent_provider_is_the_reason_when_no_real_price_is_known_yet() -> None:
    providers = {YAHOO: ProviderState(FallbackReason.QUOTA, frozenset())}
    audit = build_audit([ZZZ], QUOTES, providers, MARKETS, "x", NOW)

    assert audit.lines[0].reason == (
        "Yahoo Finance ne répond plus (quota atteint) et aucun vrai cours n'est encore connu pour "
        "cet instrument."
    )


def test_the_published_status_gives_each_provider_state() -> None:
    status: dict[str, object] = {
        "realDelayed": {
            "providers": [
                {"provider": "YAHOO_FINANCE", "fallbackReason": "QUOTA", "notFound": ["ZZZ"]},
                # Fil plus ancien : pas de liste des symboles inconnus
                {"provider": "BCT", "fallbackReason": None},
            ]
        }
    }

    assert provider_states(status) == {
        YAHOO: ProviderState(FallbackReason.QUOTA, frozenset({"ZZZ"})),
        QuoteProvider.BCT: ProviderState(None, frozenset()),
    }
    assert provider_states({}) == {}
