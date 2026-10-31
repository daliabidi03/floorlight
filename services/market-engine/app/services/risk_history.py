"""Historiques utiles au rapport de risque : clôtures journalières des instruments détenus, des taux
de change et de l'indice de référence, avec les sources citées (RSK-02, ADR-012 D13).

Les clôtures sont celles des graphiques (UI-07) : historique, puis journées du moteur dans son mode.
Les séries connues d'avance sont lues ensemble (`preload`), en une requête (NFR-01).
"""

from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import date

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
    source_codes: dict[str, set[str]] = field(default_factory=dict)


class RiskHistoryLoader:
    def __init__(self, candles: CandleService, catalogue: CatalogueRepository) -> None:
        self.candles = candles
        self.catalogue = catalogue
        self.loaded = LoadedHistories()
        self.pairs: dict[tuple[str, str], str] | None = None
        self.until: date | None = None

    def limit_to(self, until: date | None) -> None:
        """Ne lire que les clôtures d'avant `until` (clients de démonstration rejoués, ADR-017)."""
        if until != self.until:
            self.until = until
            self.loaded = LoadedHistories()

    def preload(self, symbols: Iterable[str]) -> None:
        """Lit en une fois les clôtures des symboles qui ne sont pas encore chargés."""
        missing = sorted({symbol for symbol in symbols if symbol not in self.loaded.closes})
        if not missing:
            return
        daily = self.candles.daily_closes(missing, HISTORY_SESSIONS_LOADED, self.until)
        self.loaded.closes.update(daily.closes)
        self.loaded.source_codes.update(daily.source_codes)
        for source in daily.sources:
            self.loaded.sources[source.code] = source

    def exchange_symbols(self, from_currency: str, to_currency: str) -> list[str]:
        """Paires à lire pour convertir `from_currency` en `to_currency` (aucune si identiques)."""
        pairs = self._pair_symbols()
        return [pairs[leg] for leg in _route(from_currency, to_currency, set(pairs))]

    def closes_of(self, symbol: str) -> Closes:
        """Clôtures journalières, dans la devise de cotation de l'instrument."""
        known = self.loaded.closes.get(symbol)
        if known is not None:
            return known
        if self.until is not None:
            self.preload([symbol])
            return self.loaded.closes.get(symbol, {})
        chart = self.candles.chart(symbol, Timeframe.D1, HISTORY_SESSIONS_LOADED)
        closes = {item.candle.open_time.date(): float(item.candle.close) for item in chart.candles}
        self.loaded.closes[symbol] = closes
        self.loaded.source_codes[symbol] = {source.code for source in chart.sources}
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
        if self.pairs is None:
            self.pairs = {
                (_base_currency(pair), pair.currency): pair.symbol
                for pair in self.catalogue.list_instruments(AssetClass.FOREX)
            }
        return self.pairs

    def sources(self, symbols: Iterable[str] | None = None) -> list[DataSource]:
        """Les sources des journées chargées : toutes, ou seulement celles de `symbols`."""
        if symbols is None:
            return sorted(self.loaded.sources.values(), key=lambda source: source.code)
        codes = {code for symbol in symbols for code in self.loaded.source_codes.get(symbol, set())}
        return [self.loaded.sources[code] for code in sorted(codes) if code in self.loaded.sources]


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
