"""Cotation publiée à chaque mouvement de prix (ADR-002 D5, ADR-007 D6).

Le prix simulé est un `float` (calcul statistique) ; la cotation publiée est un `Decimal` arrondi
au pas de cotation, au plus proche (pair en cas d'égalité, HALF_EVEN) : c'est le prix qu'un ordre
pourra recevoir (CLAUDE.md §9).
"""

import math
from dataclasses import dataclass
from datetime import datetime
from decimal import ROUND_HALF_EVEN, Decimal
from enum import StrEnum
from typing import Self


class DataSource(StrEnum):
    """Origine d'un prix, affichée par un badge (règle d'or 6)."""

    SIMULATED = "SIMULATED"
    HISTORICAL_REPLAY = "HISTORICAL_REPLAY"
    REAL_DELAYED = "REAL_DELAYED"
    # Obligation : prix calculé sur une courbe de taux officielle publiée, pas une cotation
    COMPUTED_FROM_CURVE = "COMPUTED_FROM_CURVE"


# Prix venus d'une source réelle : cotation différée, ou prix calculé sur une courbe officielle
REAL_SOURCES = frozenset({DataSource.REAL_DELAYED, DataSource.COMPUTED_FROM_CURVE})

# Dispersion des volumes d'un tick à l'autre (loi log-normale d'écart-type 0,5 en log).
TICK_VOLUME_DISPERSION = 0.5


def tick_volume(
    average_daily_volume: float, session_seconds: float, tick_seconds: float, noise: float
) -> int:
    """Volume échangé pendant un tick : la part du volume quotidien moyen, avec un aléa.

    volume = VQM · (durée du tick / durée de la séance) · e^(s·Z - s²/2), avec Z ~ N(0, 1) : le
    facteur aléatoire vaut 1 en moyenne, le volume quotidien moyen est donc respecté.
    """
    if average_daily_volume <= 0 or session_seconds <= 0:
        return 0
    share = average_daily_volume * tick_seconds / session_seconds
    factor = math.exp(TICK_VOLUME_DISPERSION * noise - TICK_VOLUME_DISPERSION**2 / 2)
    return round(share * factor)


def round_to_tick(price: float, tick_size: Decimal) -> Decimal:
    """Prix arrondi au multiple le plus proche du pas de cotation (ex. 0.005 pour l'argent)."""
    ticks = (Decimal(repr(price)) / tick_size).quantize(Decimal(1), rounding=ROUND_HALF_EVEN)
    return (ticks * tick_size).quantize(tick_size)


@dataclass(frozen=True, slots=True)
class SessionStatistics:
    """Statistiques de la séance en cours d'un instrument."""

    previous_close: Decimal
    open: Decimal
    high: Decimal
    low: Decimal
    volume: int

    @classmethod
    def opening(cls, previous_close: Decimal, first_price: Decimal, volume: int) -> Self:
        return cls(previous_close, first_price, first_price, first_price, volume)

    def after(self, price: Decimal, volume: int) -> Self:
        return type(self)(
            previous_close=self.previous_close,
            open=self.open,
            high=max(self.high, price),
            low=min(self.low, price),
            volume=self.volume + volume,
        )


@dataclass(frozen=True, slots=True)
class Quote:
    """`generated_at` : heure de publication, qui ordonne les cotations d'un instrument.
    `quoted_at` : instant du prix sur sa place, quand il en diffère (instant rejoué en Rejeu,
    heure de la cotation chez le fournisseur en Réel différé) ; il date la bougie en cours."""

    symbol: str
    price: Decimal
    session: SessionStatistics
    sequence: int
    generated_at: datetime
    source: DataSource
    quoted_at: datetime | None = None
    # Le fournisseur ne répond plus depuis cet instant : le prix est le dernier vrai cours, gardé
    # tel quel (règle d'or 19 : jamais un prix simulé à la place d'un vrai)
    feed_interrupted_since: datetime | None = None

    @property
    def is_real(self) -> bool:
        return self.source in REAL_SOURCES

    @property
    def change(self) -> Decimal:
        return self.price - self.session.previous_close

    @property
    def market_time(self) -> datetime:
        """Instant du prix sur sa place : l'heure de publication pour un prix simulé."""
        return self.generated_at if self.quoted_at is None else self.quoted_at

    def to_message(self) -> dict[str, object]:
        """Message JSON publié sur Redis : montants en texte, horodatage UTC ISO 8601."""
        return {
            "schemaVersion": 1,
            "symbol": self.symbol,
            "price": str(self.price),
            "previousClose": str(self.session.previous_close),
            "open": str(self.session.open),
            "high": str(self.session.high),
            "low": str(self.session.low),
            "volume": self.session.volume,
            "sequence": self.sequence,
            "generatedAt": _iso(self.generated_at),
            "quotedAt": _iso(self.market_time),
            "source": self.source.value,
            "feedInterruptedSince": (
                None if self.feed_interrupted_since is None else _iso(self.feed_interrupted_since)
            ),
        }


def _iso(moment: datetime) -> str:
    return moment.isoformat().replace("+00:00", "Z")


def quote_from_message(message: dict[str, object]) -> Quote:
    """Relit une cotation publiée (`to_message`), par exemple la dernière connue au redémarrage."""
    generated_at = datetime.fromisoformat(str(message["generatedAt"]))
    quoted_at = datetime.fromisoformat(str(message.get("quotedAt", message["generatedAt"])))
    return Quote(
        symbol=str(message["symbol"]),
        price=Decimal(str(message["price"])),
        session=SessionStatistics(
            previous_close=Decimal(str(message["previousClose"])),
            open=Decimal(str(message["open"])),
            high=Decimal(str(message["high"])),
            low=Decimal(str(message["low"])),
            volume=int(str(message["volume"])),
        ),
        sequence=int(str(message["sequence"])),
        generated_at=generated_at,
        source=DataSource(str(message["source"])),
        # Message publié avant l'ajout de quotedAt : le prix date de sa publication
        quoted_at=None if quoted_at == generated_at else quoted_at,
        feed_interrupted_since=(
            None
            if message.get("feedInterruptedSince") is None
            else datetime.fromisoformat(str(message["feedInterruptedSince"]))
        ),
    )
