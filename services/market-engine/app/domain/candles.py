"""Bougies (chandeliers) : agrégation des prix par période (UI-07, ANA-03, ADR-007 D8).

- M1, M5, H1 : périodes alignées sur l'heure UTC (14:00, 14:05…) ;
- D1 : la journée de bourse de la place (voir `trading_date`) ;
- W1, MN1 : calculées à la demande à partir des bougies D1 (semaine du lundi, mois civil).

Montants en `Decimal` : une bougie reprend les cotations publiées, déjà arrondies au pas.
"""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass, replace
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from enum import StrEnum
from typing import Self
from zoneinfo import ZoneInfo

from app.domain.engine_settings import MarketMode


class Timeframe(StrEnum):
    """Unités de temps des graphiques (UI-07 : de 1 minute à 1 mois)."""

    M1 = "M1"
    M5 = "M5"
    H1 = "H1"
    D1 = "D1"
    W1 = "W1"
    MN1 = "MN1"


class CandleSeries(StrEnum):
    """Série d'une bougie : prix du moteur (mode Simulé), historique importé (ou synthétique),
    rejeu en cours, cotations réelles différées. Une série par origine : un graphique ne mélange
    jamais deux origines dans une même bougie."""

    LIVE = "LIVE"
    HISTORICAL = "HISTORICAL"
    REPLAY = "REPLAY"
    REAL = "REAL"


def series_of_mode(mode: MarketMode) -> CandleSeries:
    """Série des bougies construites en direct dans ce mode."""
    if mode is MarketMode.HISTORICAL_REPLAY:
        return CandleSeries.REPLAY
    if mode is MarketMode.REAL_DELAYED:
        return CandleSeries.REAL
    return CandleSeries.LIVE


# Durée de conservation des bougies de la série LIVE (taille de la base, ADR-006 §4, ADR-007 D8) ;
# les bougies D1 sont gardées.
LIVE_RETENTION = {
    "M1": timedelta(days=7),
    "M5": timedelta(days=60),
    "H1": timedelta(days=730),
}

# Périodes agrégées et enregistrées en continu ; W1 et MN1 sont calculées à partir de D1.
STORED_TIMEFRAMES = (Timeframe.M1, Timeframe.M5, Timeframe.H1, Timeframe.D1)
INTRADAY_LENGTH = {
    Timeframe.M1: timedelta(minutes=1),
    Timeframe.M5: timedelta(minutes=5),
    Timeframe.H1: timedelta(hours=1),
}
EPOCH = datetime(1970, 1, 1, tzinfo=UTC)


@dataclass(frozen=True, slots=True)
class Candle:
    open_time: datetime
    open: Decimal
    high: Decimal
    low: Decimal
    close: Decimal
    volume: int

    def with_price(self, price: Decimal, volume: int) -> Self:
        return replace(
            self,
            high=max(self.high, price),
            low=min(self.low, price),
            close=price,
            volume=self.volume + volume,
        )


def trading_date(at: datetime, timezone: ZoneInfo, day_starts_at: time = time(0)) -> date:
    """Journée de bourse d'un instant, dans le fuseau de la place.

    Sur le Forex et le CME, la journée commence à 17:00 (New York ou Chicago) : un prix de
    dimanche 18:00 compte pour la journée de lundi. Ailleurs, elle commence à minuit.
    """
    local = at.astimezone(timezone)
    if day_starts_at == time(0):
        return local.date()
    starts_today = datetime.combine(local.date(), day_starts_at, tzinfo=timezone)
    return local.date() + timedelta(days=1) if local >= starts_today else local.date()


def bucket_start(
    at: datetime, timeframe: Timeframe, timezone: ZoneInfo, day_starts_at: time = time(0)
) -> datetime:
    """Début (UTC) de la bougie qui contient `at`. Une bougie D1 est datée de sa journée."""
    if timeframe in INTRADAY_LENGTH:
        length = INTRADAY_LENGTH[timeframe]
        elapsed = (at - EPOCH) // length
        return EPOCH + elapsed * length
    if timeframe is Timeframe.D1:
        day = trading_date(at, timezone, day_starts_at)
        return datetime.combine(day, time(0), tzinfo=UTC)
    raise ValueError(f"{timeframe} se calcule à partir des bougies D1")


def aggregate_daily(candles: Iterable[Candle], timeframe: Timeframe) -> list[Candle]:
    """Regroupe des bougies D1 (triées) en semaines (lundi) ou en mois."""
    if timeframe not in (Timeframe.W1, Timeframe.MN1):
        raise ValueError("seules W1 et MN1 se calculent à partir de D1")
    grouped: dict[date, Candle] = {}
    for candle in candles:
        day = candle.open_time.date()
        start = (
            day - timedelta(days=day.weekday()) if timeframe is Timeframe.W1 else day.replace(day=1)
        )
        known = grouped.get(start)
        if known is None:
            grouped[start] = replace(candle, open_time=datetime.combine(start, time(0), tzinfo=UTC))
        else:
            grouped[start] = replace(
                known,
                high=max(known.high, candle.high),
                low=min(known.low, candle.low),
                close=candle.close,
                volume=known.volume + candle.volume,
            )
    return list(grouped.values())


@dataclass(slots=True)
class _OpenCandle:
    candle: Candle
    unsaved_volume: int


class CandleAggregator:
    """Bougies en cours de chaque instrument, mises à jour à chaque cotation.

    `pending()` rend les bougies modifiées depuis le dernier enregistrement, avec le volume ajouté
    depuis : l'enregistrement additionne ce volume à celui déjà en base. Après un redémarrage en
    pleine bougie, rien n'est perdu ni compté deux fois.

    Une bougie qui se termine avant d'être enregistrée (nouvelle minute entre deux
    enregistrements) est gardée à part jusqu'à son enregistrement : sa fin n'est pas perdue.
    """

    def __init__(self) -> None:
        self._open: dict[tuple[str, Timeframe], _OpenCandle] = {}
        self._changed: set[tuple[str, Timeframe]] = set()
        self._finished: list[tuple[str, Timeframe, Candle, int]] = []

    def add(
        self,
        symbol: str,
        at: datetime,
        price: Decimal,
        volume: int,
        timezone: ZoneInfo,
        day_starts_at: time = time(0),
    ) -> None:
        for timeframe in STORED_TIMEFRAMES:
            key = (symbol, timeframe)
            start = bucket_start(at, timeframe, timezone, day_starts_at)
            current = self._open.get(key)
            if current is None or current.candle.open_time != start:
                if current is not None and key in self._changed:
                    self._finished.append(
                        (symbol, timeframe, current.candle, current.unsaved_volume)
                    )
                self._open[key] = _OpenCandle(
                    Candle(start, price, price, price, price, volume), volume
                )
            else:
                current.candle = current.candle.with_price(price, volume)
                current.unsaved_volume += volume
            self._changed.add(key)

    def pending(self) -> list[tuple[str, Timeframe, Candle, int]]:
        """Bougies à enregistrer : (symbole, période, bougie, volume ajouté depuis l'envoi)."""
        pending = list(self._finished)
        for symbol, timeframe in sorted(self._changed):
            open_candle = self._open[(symbol, timeframe)]
            pending.append((symbol, timeframe, open_candle.candle, open_candle.unsaved_volume))
        return pending

    def mark_saved(self, saved: Sequence[tuple[str, Timeframe, Candle, int]]) -> None:
        """Retire le volume enregistré ; une bougie modifiée entre-temps reste à enregistrer."""
        self._finished = [item for item in self._finished if not any(item is s for s in saved)]
        for symbol, timeframe, candle, saved_volume in saved:
            current = self._open.get((symbol, timeframe))
            if current is None or current.candle.open_time != candle.open_time:
                continue
            current.unsaved_volume -= saved_volume
            if current.candle == candle:
                self._changed.discard((symbol, timeframe))
