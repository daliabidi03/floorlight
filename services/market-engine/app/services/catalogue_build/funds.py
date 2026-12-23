"""Les ETF du catalogue (EXT-244, ADR-113) : des fonds cotés qui suivent un indice.

Choisis chez les plus échangés de trois places déjà au catalogue (Nasdaq, Xetra, Euronext Paris).
Seuls le nom, l'indice suivi et l'émetteur sont écrits ici ; le cours, la volatilité et le volume
viennent de Yahoo Finance (`task data:etf`).
"""

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import date
from typing import Any

from app.domain.instrument_definition import INDEX_START
from app.services.catalogue_build.builder import (
    _decimal_price,
    _market_delay,
    _market_tick,
    _reference_text,
    _volatility,
    yahoo_reference,
)

INVESCO = ("Invesco", "https://www.invesco.com/qqq-etf/en/home.html")
ISHARES = ("iShares (BlackRock)", "https://www.ishares.com/")
VANGUARD = ("Vanguard", "https://investor.vanguard.com/")
AMUNDI = ("Amundi", "https://www.amundietf.com/")


@dataclass(frozen=True, slots=True)
class Fund:
    symbol: str
    name: str
    market_code: str
    yahoo_symbol: str
    tracked_index: str
    issuer: tuple[str, str]


FUNDS: tuple[Fund, ...] = (
    Fund("QQQ", "Invesco QQQ Trust (ETF)", "NASDAQ", "QQQ", "Nasdaq-100", INVESCO),
    Fund("ACWI", "iShares MSCI ACWI ETF", "NASDAQ", "ACWI", "MSCI ACWI", ISHARES),
    Fund(
        "VXUS",
        "Vanguard Total International Stock ETF",
        "NASDAQ",
        "VXUS",
        "FTSE Global All Cap ex US",
        VANGUARD,
    ),
    Fund(
        "SOXX", "iShares Semiconductor ETF", "NASDAQ", "SOXX", "NYSE Semiconductor Index", ISHARES
    ),
    Fund("SXR8", "iShares Core S&P 500 UCITS ETF", "XETRA", "SXR8.DE", "S&P 500", ISHARES),
    Fund("EUNL", "iShares Core MSCI World UCITS ETF", "XETRA", "EUNL.DE", "MSCI World", ISHARES),
    Fund("CAC", "Amundi CAC 40 UCITS ETF", "EURONEXT_PARIS", "CAC.PA", "CAC 40", AMUNDI),
    Fund(
        "CW8", "Amundi MSCI World Swap UCITS ETF", "EURONEXT_PARIS", "CW8.PA", "MSCI World", AMUNDI
    ),
)


def _until(document: Mapping[str, Any] | None, today: date) -> dict[str, Any] | None:
    """Le graphique sans la séance du jour, peut-être en cours : son cours n'est pas une clôture."""
    results = (document or {}).get("chart", {}).get("result") or []
    if not results:
        return None
    result = results[0]
    stamps = result.get("timestamp") or []
    kept = [i for i, stamp in enumerate(stamps) if date.fromtimestamp(stamp) < today]
    quote = (result.get("indicators", {}).get("quote") or [{}])[0]
    trimmed = {key: [values[i] for i in kept] for key, values in quote.items() if values}
    return {
        "chart": {
            "result": [
                {
                    **result,
                    "timestamp": [stamps[i] for i in kept],
                    "indicators": {"quote": [trimmed]},
                }
            ]
        }
    }


def fund_row(fund: Fund, document: Mapping[str, Any] | None, today: date) -> dict[str, Any]:
    """La ligne du catalogue d'un ETF ; une erreur si Yahoo n'en donne aucun cours."""
    reference = yahoo_reference(_until(document, today))
    if reference is None:
        raise ValueError(f"{fund.symbol} : aucun cours chez Yahoo.")
    statistics = reference.statistics
    issuer, website = fund.issuer
    return {
        "symbol": fund.symbol,
        "name": fund.name,
        "marketCode": fund.market_code,
        "currency": reference.currency,
        "tickSize": str(_market_tick(fund.market_code)),
        "description": f"ETF : un fonds coté en bourse qui suit l'indice {fund.tracked_index}.",
        "attributes": {
            "isEtf": True,
            "issuer": issuer,
            "trackedIndex": fund.tracked_index,
            "officialWebsite": website,
        },
        "historySymbol": fund.yahoo_symbol,
        "referencePrice": str(_decimal_price(statistics.last_close, reference.price_scale)),
        "referencePriceAsOf": statistics.last_day.isoformat(),
        "referencePriceSource": _reference_text(statistics.last_day),
        "quoteProvider": "YAHOO_FINANCE",
        "quoteDelayMinutes": _market_delay(fund.market_code),
        "providerPriceScale": str(reference.price_scale),
        "model": "MERTON",
        # Un panier diversifié : les paramètres de départ d'un indice, sa volatilité mesurée
        "parameters": {
            **INDEX_START,
            "volatility": _volatility(statistics.volatility, INDEX_START["volatility"]),
            "averageDailyVolume": round(statistics.average_daily_volume),
        },
    }


def build_funds(
    read_chart: Callable[[str], Mapping[str, Any] | None], today: date
) -> list[dict[str, Any]]:
    return [fund_row(fund, read_chart(fund.yahoo_symbol), today) for fund in FUNDS]
