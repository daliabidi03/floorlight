"""Les séries d'entraînement des modèles (ADR-020 D6, ADR-028 D3).

Un pipeline demande ses séries à une source (`TrainingDataSource`), jamais à une base : la source
d'aujourd'hui (market-engine, historique Yahoo Finance en local) se remplace par une source
officielle avant toute mise en ligne, sans toucher aux pipelines.
"""

from dataclasses import dataclass
from datetime import datetime
from typing import Protocol


@dataclass(frozen=True)
class DataSourceInfo:
    """Une source des journées d'une série, citée à l'écran (règle d'or 6)."""

    code: str
    name: str
    url: str | None
    licence: str
    # Date de récupération des données (ISO 8601), si la source en a une
    retrieved_at: str | None


@dataclass(frozen=True)
class DailySeries:
    """Clôtures quotidiennes d'un instrument, de la plus ancienne à la plus récente."""

    symbol: str
    asset_class: str
    currency: str
    days: list[str]
    closes: list[float]
    volumes: list[float]
    sources: list[str]
    # Journée observée sur un marché (et non produite par un modèle : synthétique, simulée…)
    observed: list[bool]
    # La description de chaque source citée par `sources`
    source_infos: list[DataSourceInfo]

    @property
    def has_synthetic_days(self) -> bool:
        return not all(self.observed)

    def source_codes(self) -> list[str]:
        return sorted(set(self.sources))

    def used_sources(self) -> list[DataSourceInfo]:
        """Les sources des journées de la série, dans l'ordre de leurs codes."""
        used = set(self.sources)
        return sorted(
            (info for info in self.source_infos if info.code in used), key=lambda info: info.code
        )


class TrainingDataSource(Protocol):
    def daily_series(self, symbol: str, sessions: int) -> DailySeries: ...


@dataclass(frozen=True)
class NewsTitle:
    """Un titre d'actualité : jamais le texte de l'article, qui n'est pas stocké."""

    id: int
    title: str
    link: str
    publisher: str
    published_at: datetime
    language: str
    symbols: tuple[str, ...]


class NewsTitleSource(Protocol):
    def articles_after(self, after_id: int, limit: int) -> list[NewsTitle]: ...


class SeriesNotFoundError(Exception):
    """L'instrument n'existe pas ou n'est plus actif."""

    def __init__(self, symbol: str) -> None:
        super().__init__(f"Instrument inconnu : {symbol}")
        self.symbol = symbol


class TrainingDataUnavailableError(Exception):
    """La source ne répond pas : l'entraînement ou la prédiction attend son retour."""
