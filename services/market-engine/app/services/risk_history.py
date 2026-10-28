"""Historiques utiles au rapport de risque : clôtures journalières des instruments détenus, des taux
de change et de l'indice de référence, avec les sources citées (RSK-02, ADR-012 D13).

Les clôtures sont celles des graphiques (UI-07) : historique, puis journées du moteur dans son mode.
"""

from collections.abc import Iterable
from dataclasses import dataclass, field

from app.domain.candles import Timeframe
from app.domain.instrument import AssetClass, Instrument
from app.domain.portfolio_history import (
    CROSS_CURRENCY,
    Closes,
    MissingExchangeRateError,
    exchange_rate_history,
)
from app.services.candle_service import CandleService
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSource

# Séances chargées par série : de quoi trouver 253 journées communes malgré les jours fériés
HISTORY_SESSIONS_LOADED = 400


@dataclass
class LoadedHistories:
    """Clôtures par symbole, et toutes les sources citées par les journées chargées."""

    closes: dict[str, Closes] = field(default_factory=dict)
    sources: dict[str, DataSource] = field(default_factory=dict)


class RiskHistoryLoader:
    def __init__(self, candles: CandleService, catalogue: CatalogueRepository) -> None:
        self.candles = candles
        self.catalogue = catalogue
        self.loaded = LoadedHistories()

    def closes_of(self, symbol: str) -> Closes:
        """Clôtures journalières, dans la devise de cotation de l'instrument."""
        known = self.loaded.closes.get(symbol)
        if known is not None:
            return known
        chart = self.candles.chart(symbol, Timeframe.D1, HISTORY_SESSIONS_LOADED)
        closes = {item.candle.open_time.date(): float(item.candle.close) for item in chart.candles}
        self.loaded.closes[symbol] = closes
        for source in chart.sources:
            self.loaded.sources[source.code] = source
        return closes

    def exchange_rates(self, from_currency: str, to_currency: str) -> Closes | None:
        """Taux de chaque journée (1 `from_currency` = x `to_currency`), paires lues au besoin."""
        pairs = self._pair_symbols()
        legs = _route(from_currency, to_currency, set(pairs))
        loaded = {leg: self.closes_of(pairs[leg]) for leg in legs}
        return exchange_rate_history(from_currency, to_currency, loaded)

    def _pair_symbols(self) -> dict[tuple[str, str], str]:
        return {
            (_base_currency(pair), pair.currency): pair.symbol
            for pair in self.catalogue.list_instruments(AssetClass.FOREX)
        }

    def sources(self) -> list[DataSource]:
        return sorted(self.loaded.sources.values(), key=lambda source: source.code)


def _base_currency(pair: Instrument) -> str:
    """Devise de base d'une paire : celle de ses caractéristiques, sinon les 3 premières lettres."""
    return str(pair.attributes.get("baseCurrency", pair.symbol[:3]))


def _route(
    from_currency: str, to_currency: str, available: Iterable[tuple[str, str]]
) -> list[tuple[str, str]]:
    """Paires à charger : directe ou inverse, sinon les deux jambes croisées par le dollar."""
    pairs = set(available)
    if from_currency == to_currency:
        return []
    direct = _available_leg(from_currency, to_currency, pairs)
    if direct is not None:
        return [direct]
    legs = []
    for start, end in ((from_currency, CROSS_CURRENCY), (CROSS_CURRENCY, to_currency)):
        if start == end:
            continue
        leg = _available_leg(start, end, pairs)
        if leg is None:
            raise MissingExchangeRateError(
                f"aucun taux pour convertir {from_currency} en {to_currency}"
            )
        legs.append(leg)
    return legs


def _available_leg(start: str, end: str, pairs: set[tuple[str, str]]) -> tuple[str, str] | None:
    """La paire (début, fin) si elle est cotée, sinon son inverse, sinon aucune."""
    return next((pair for pair in ((start, end), (end, start)) if pair in pairs), None)
