"""Ce que le worker attend d'un fil des prix, quel que soit le mode (Simulé, Rejeu historique,
Réel différé)."""

from datetime import datetime
from typing import Protocol

from app.domain.candles import Candle, Timeframe
from app.domain.engine_settings import EngineSettings
from app.domain.quote import Quote
from app.services.price_feed import FeedStatus

PendingCandles = list[tuple[str, Timeframe, Candle, int]]


class MarketFeed(Protocol):
    settings: EngineSettings

    def tick(self, now: datetime) -> list[Quote]:
        """Un pas du marché : les cotations des instruments qui ont bougé."""

    def initial_quotes(self, now: datetime) -> list[Quote]:
        """Au démarrage du fil : un dernier prix connu pour chaque instrument."""

    def status(self, now: datetime) -> FeedStatus:
        """État publié (battement de cœur, mode, horloge du rejeu)."""

    def pending_candles(self) -> PendingCandles:
        """Bougies modifiées depuis le dernier enregistrement."""

    def mark_candles_saved(self, saved: PendingCandles) -> None:
        """Bougies enregistrées : leur volume n'est plus à envoyer."""

    def candle_source(self, symbol: str) -> str:
        """Source enregistrée avec les bougies de l'instrument (table `data_sources`)."""
