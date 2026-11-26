"""Les sources citées sous le graphique d'un instrument (EXT-242, A.2 n° 2).

Les bougies du fil des prix portent la source du mode entier (« Yahoo Finance et Banque centrale de
Tunisie, mode Réel différé ») : sous le graphique d'Apple, la ligne citait aussi la BCT, et la date
de récupération de l'historique importé (« récupéré le 04/11/2026 ») sous un graphique qui allait au
25/11. Chaque source citée est désormais celle de cet instrument (Yahoo Finance, avec la page de son
symbole, ou la BCT pour une paire en dinar), une seule fois, avec la date de sa dernière séance dans
le graphique.
"""

from collections.abc import Iterable, Mapping
from dataclasses import replace
from datetime import UTC, date
from typing import Protocol

from app.domain.candles import Candle
from app.domain.quote import DataSource as PriceSource
from app.domain.quote_route import QuoteProvider, QuoteRoute
from app.services.data_source_repository import DataSource

# La source de chaque fournisseur de cotations du mode Réel différé
PROVIDER_SOURCES = {
    QuoteProvider.YAHOO_FINANCE: "YAHOO_FINANCE",
    QuoteProvider.BCT: "BCT_RATES",
    QuoteProvider.OFFICIAL_CURVE: "COMPUTED_FROM_CURVE",
}
YAHOO_QUOTE_PAGE = "https://finance.yahoo.com/quote/{ticker}"
YAHOO_NAME = "Yahoo Finance"


class SourcedCandle(Protocol):
    """Une bougie du graphique et le code de sa source."""

    @property
    def candle(self) -> Candle: ...

    @property
    def source(self) -> str: ...


def cited_code(code: str, route: QuoteRoute | None) -> str:
    """La source d'une bougie, ramenée à son fournisseur pour une bougie du mode Réel différé."""
    if code == PriceSource.REAL_DELAYED and route is not None:
        return PROVIDER_SOURCES.get(route.provider, code)
    return code


def last_sessions(chart: Iterable[SourcedCandle], route: QuoteRoute | None) -> dict[str, date]:
    """La dernière séance du graphique pour chaque source citée, en jours UTC."""
    last: dict[str, date] = {}
    for item in chart:
        code = cited_code(item.source, route)
        day = item.candle.open_time.astimezone(UTC).date()
        if code not in last or day > last[code]:
            last[code] = day
    return last


def cite(
    sources: Iterable[DataSource], sessions: Mapping[str, date], route: QuoteRoute | None
) -> list[DataSource]:
    """Chaque source avec sa dernière séance ; Yahoo Finance par son nom et la page du symbole."""
    cited = []
    for source in sources:
        if source.code not in sessions:
            continue
        if source.code == "YAHOO_FINANCE" and route is not None:
            source = replace(
                source,
                name=YAHOO_NAME,
                url=YAHOO_QUOTE_PAGE.format(ticker=route.ticker)
                if route.provider is QuoteProvider.YAHOO_FINANCE
                else source.url,
            )
        cited.append(replace(source, last_session=sessions[source.code]))
    return sorted(cited, key=lambda source: source.last_session or date.min, reverse=True)
