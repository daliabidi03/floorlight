"""Bougies en base (schéma `market`) : enregistrement, lecture, conservation (ADR-007 D8)."""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import Engine, text

from app.domain.candles import LIVE_RETENTION, Candle, CandleSeries, Timeframe


@dataclass(frozen=True, slots=True)
class StoredCandle:
    candle: Candle
    series: CandleSeries
    source: str


@dataclass(frozen=True, slots=True)
class HistoryRange:
    symbol: str
    first_day: date
    last_day: date
    source: str


class CandleRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def save_aggregated(
        self,
        pending: Sequence[tuple[str, Timeframe, Candle, int]],
        series: CandleSeries,
        source: str,
    ) -> None:
        """Bougies en cours du fil : le volume reçu s'ajoute à celui déjà enregistré."""
        if not pending:
            return
        statement = text(
            """
            INSERT INTO candles (symbol, timeframe, series, open_time, open, high, low, close,
                                 volume, source)
            VALUES (:symbol, :timeframe, :series, :open_time, :open, :high, :low, :close,
                    :volume, :source)
            ON CONFLICT (symbol, timeframe, series, open_time) DO UPDATE SET
                high   = GREATEST(candles.high, EXCLUDED.high),
                low    = LEAST(candles.low, EXCLUDED.low),
                close  = EXCLUDED.close,
                volume = candles.volume + EXCLUDED.volume,
                source = EXCLUDED.source
            """
        )
        rows = [
            {
                "symbol": symbol,
                "timeframe": timeframe.value,
                "series": series.value,
                "open_time": candle.open_time,
                "open": candle.open,
                "high": candle.high,
                "low": candle.low,
                "close": candle.close,
                "volume": added_volume,
                "source": source,
            }
            for symbol, timeframe, candle, added_volume in pending
        ]
        with self.engine.begin() as connection:
            connection.execute(statement, rows)

    def replace_history(self, symbol: str, candles: Sequence[Candle], source: str) -> int:
        """Remplace l'historique journalier d'un instrument (ex. synthétique → réel importé)."""
        with self.engine.begin() as connection:
            connection.execute(
                text("DELETE FROM candles WHERE symbol = :symbol AND series = 'HISTORICAL'"),
                {"symbol": symbol},
            )
            if candles:
                connection.execute(
                    text(
                        """
                        INSERT INTO candles (symbol, timeframe, series, open_time, open, high,
                                             low, close, volume, source)
                        VALUES (:symbol, 'D1', 'HISTORICAL', :open_time, :open, :high, :low,
                                :close, :volume, :source)
                        """
                    ),
                    [
                        {
                            "symbol": symbol,
                            "open_time": candle.open_time,
                            "open": candle.open,
                            "high": candle.high,
                            "low": candle.low,
                            "close": candle.close,
                            "volume": candle.volume,
                            "source": source,
                        }
                        for candle in candles
                    ],
                )
        return len(candles)

    def load(
        self,
        symbol: str,
        timeframe: Timeframe,
        series: Sequence[CandleSeries],
        limit: int,
        since: datetime | None = None,
    ) -> list[StoredCandle]:
        """Les `limit` bougies les plus récentes des séries demandées, triées dans le temps."""
        query = text(
            """
            SELECT open_time, open, high, low, close, volume, series, source
            FROM (
                SELECT * FROM candles
                WHERE symbol = :symbol
                  AND timeframe = :timeframe
                  AND series = ANY(:series)
                  AND (CAST(:since AS timestamptz) IS NULL OR open_time >= :since)
                ORDER BY open_time DESC
                LIMIT :limit
            ) AS latest
            ORDER BY open_time
            """
        )
        parameters = {
            "symbol": symbol,
            "timeframe": timeframe.value,
            "series": [item.value for item in series],
            "since": since,
            "limit": limit,
        }
        with self.engine.connect() as connection:
            rows = connection.execute(query, parameters).mappings().all()
        return [
            StoredCandle(
                Candle(
                    open_time=row["open_time"],
                    open=Decimal(row["open"]).normalize(),
                    high=Decimal(row["high"]).normalize(),
                    low=Decimal(row["low"]).normalize(),
                    close=Decimal(row["close"]).normalize(),
                    volume=row["volume"],
                ),
                CandleSeries(row["series"]),
                row["source"],
            )
            for row in rows
        ]

    def history_ranges(self) -> dict[str, HistoryRange]:
        """Première et dernière journée d'historique de chaque instrument."""
        query = text(
            """
            SELECT symbol, MIN(open_time)::date AS first_day, MAX(open_time)::date AS last_day,
                   MIN(source) AS source
            FROM candles
            WHERE timeframe = 'D1' AND series = 'HISTORICAL'
            GROUP BY symbol
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings().all()
        return {row["symbol"]: HistoryRange(**row) for row in rows}

    def last_live_closes(self) -> dict[str, Decimal]:
        """Dernière clôture LIVE de chaque instrument (reprise du mode Simulé après un rejeu)."""
        query = text(
            """
            SELECT DISTINCT ON (symbol) symbol, close
            FROM candles
            WHERE series = 'LIVE' AND timeframe = 'M1'
            ORDER BY symbol, open_time DESC
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings().all()
        return {row["symbol"]: Decimal(row["close"]) for row in rows}

    def purge_live(self, now: datetime) -> int:
        """Supprime les bougies LIVE trop anciennes (M1 : 7 jours, M5 : 60 jours, H1 : 2 ans)."""
        deleted = 0
        with self.engine.begin() as connection:
            for timeframe, retention in LIVE_RETENTION.items():
                result = connection.execute(
                    text(
                        """
                        DELETE FROM candles
                        WHERE series = 'LIVE' AND timeframe = :timeframe AND open_time < :limit
                        """
                    ),
                    {"timeframe": timeframe, "limit": now - retention},
                )
                deleted += result.rowcount
        return deleted
