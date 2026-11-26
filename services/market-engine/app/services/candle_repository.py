"""Bougies en base (schéma `market`) : enregistrement, lecture, conservation (ADR-007 D8)."""

from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from sqlalchemy import Engine, text

from app.domain.candles import LIVE_RETENTION, Candle, CandleSeries, Timeframe
from app.domain.decimals import without_trailing_zeros
from app.domain.monthly_partitions import last_month_to_prepare
from app.domain.quote import DataSource, Quote, SessionStatistics

# Source de l'historique synthétique (F-MKT-12), créé quand aucune donnée réelle n'est importée
SYNTHETIC_SOURCE = "SYNTHETIC"
# Bornes de l'historique d'un instrument, écrites avec lui (migration 0027) : une seule source par
# instrument, puisque l'historique est toujours écrit d'un bloc
RECORD_HISTORY_RANGE = text(
    """
    INSERT INTO history_ranges (symbol, first_day, last_day, source, sessions)
    VALUES (:symbol, :first_day, :last_day, :source, :sessions)
    ON CONFLICT (symbol) DO UPDATE
    SET first_day = excluded.first_day, last_day = excluded.last_day, source = excluded.source,
        sessions = excluded.sessions, updated_at = now()
    """
)


@dataclass(frozen=True, slots=True)
class StoredCandle:
    candle: Candle
    series: CandleSeries
    source: str

    @property
    def open_time(self) -> datetime:
        return self.candle.open_time


@dataclass(frozen=True, slots=True)
class StoredClose:
    """Clôture journalière seule : le risque et la performance n'ont besoin que d'elle."""

    symbol: str
    open_time: datetime
    close: float
    series: CandleSeries
    source: str


@dataclass(frozen=True, slots=True)
class HistoryRange:
    symbol: str
    first_day: date
    last_day: date
    source: str
    sessions: int = 0
    updated_at: datetime | None = None
    # Vrai si tout l'historique est synthétique (instrument sans données réelles importées)
    is_synthetic: bool = False


@dataclass(frozen=True, slots=True)
class StoredRealCandle:
    """Une bougie journalière d'historique réel, avec son instrument et sa source."""

    symbol: str
    candle: Candle
    source: str


class CandleRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def save_aggregated(
        self,
        pending: Sequence[tuple[str, Timeframe, Candle, int]],
        series: CandleSeries,
        source_of: Callable[[str], str],
    ) -> None:
        """Bougies en cours du fil : le volume reçu s'ajoute à celui déjà enregistré.
        `source_of` : la source de chaque instrument (en Réel différé, une obligation reste
        simulée)."""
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
                "source": source_of(symbol),
            }
            for symbol, timeframe, candle, added_volume in pending
        ]
        with self.engine.begin() as connection:
            connection.execute(statement, rows)

    def add_histories(self, histories: Iterable[tuple[str, Sequence[Candle]]], source: str) -> int:
        """Ajoute l'historique journalier d'instruments qui n'en ont aucun, en un seul `COPY`.

        Au démarrage sur une base neuve, plus de 1 000 instruments et 1,3 million de bougies
        (ADR-016) : une insertion ligne à ligne prenait plusieurs minutes sur la CI. `histories`
        peut être un générateur : chaque historique est écrit puis oublié, jamais tous en mémoire.
        """
        count = 0
        ranges: list[dict[str, object]] = []
        with self.engine.begin() as connection:
            cursor = connection.connection.cursor()
            with cursor.copy(
                "COPY candles (symbol, timeframe, series, open_time, open, high, low, close, "
                "volume, source) FROM STDIN"
            ) as copy:
                for symbol, candles in histories:
                    for candle in candles:
                        copy.write_row(
                            (
                                symbol,
                                "D1",
                                "HISTORICAL",
                                candle.open_time,
                                candle.open,
                                candle.high,
                                candle.low,
                                candle.close,
                                candle.volume,
                                source,
                            )
                        )
                    count += len(candles)
                    if candles:
                        ranges.append(_history_range(symbol, candles, source))
            if ranges:
                connection.execute(RECORD_HISTORY_RANGE, ranges)
        return count

    def append_history(self, symbol: str, candles: Sequence[Candle], source: str) -> int:
        """Ajoute à l'historique journalier d'un instrument les séances qu'il n'a pas encore
        (prolongement quotidien, EXT-242) : une journée déjà connue n'est jamais réécrite. Les
        bornes de l'historique suivent ; rend le nombre de séances ajoutées."""
        if not candles:
            return 0
        insert = text(
            """
            INSERT INTO candles (symbol, timeframe, series, open_time, open, high, low, close,
                                 volume, source)
            VALUES (:symbol, 'D1', 'HISTORICAL', :open_time, :open, :high, :low, :close,
                    :volume, :source)
            ON CONFLICT (symbol, timeframe, series, open_time) DO NOTHING
            """
        )
        added = 0
        with self.engine.begin() as connection:
            # Une séance à la fois (une vingtaine au plus) : le nombre de lignes écrites est sûr
            for candle in candles:
                result = connection.execute(
                    insert,
                    {
                        "symbol": symbol,
                        "open_time": candle.open_time,
                        "open": candle.open,
                        "high": candle.high,
                        "low": candle.low,
                        "close": candle.close,
                        "volume": candle.volume,
                        "source": source,
                    },
                )
                added += result.rowcount
            if added > 0:
                extent = _history_range(symbol, candles, source)
                connection.execute(
                    text(
                        """
                        UPDATE history_ranges
                        SET last_day = GREATEST(last_day, :last_day),
                            sessions = sessions + :added, updated_at = now()
                        WHERE symbol = :symbol
                        """
                    ),
                    {"symbol": symbol, "last_day": extent["last_day"], "added": added},
                )
        return added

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
                connection.execute(RECORD_HISTORY_RANGE, _history_range(symbol, candles, source))
            else:
                connection.execute(
                    text("DELETE FROM history_ranges WHERE symbol = :symbol"), {"symbol": symbol}
                )
        return len(candles)

    def load(
        self,
        symbol: str,
        timeframe: Timeframe,
        series: Sequence[CandleSeries],
        limit: int,
        since: datetime | None = None,
        before: datetime | None = None,
    ) -> list[StoredCandle]:
        """Les `limit` bougies les plus récentes des séries demandées, triées dans le temps.

        `before` exclut les bougies à partir de cet instant (le rejeu ne montre pas l'avenir).
        """
        query = text(
            """
            SELECT open_time, open, high, low, close, volume, series, source
            FROM (
                SELECT * FROM candles
                WHERE symbol = :symbol
                  AND timeframe = :timeframe
                  AND series = ANY(:series)
                  AND (CAST(:since AS timestamptz) IS NULL OR open_time >= :since)
                  AND (CAST(:before AS timestamptz) IS NULL OR open_time < :before)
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
            "before": before,
            "limit": limit,
        }
        with self.engine.connect() as connection:
            rows = connection.execute(query, parameters).mappings().all()
        return [
            StoredCandle(
                Candle(
                    open_time=row["open_time"],
                    open=without_trailing_zeros(Decimal(row["open"])),
                    high=without_trailing_zeros(Decimal(row["high"])),
                    low=without_trailing_zeros(Decimal(row["low"])),
                    close=without_trailing_zeros(Decimal(row["close"])),
                    volume=row["volume"],
                ),
                CandleSeries(row["series"]),
                row["source"],
            )
            for row in rows
        ]

    def load_daily_closes(
        self,
        symbols: Sequence[str],
        live_series: CandleSeries,
        limit: int,
        historical_before: datetime | None = None,
    ) -> list[StoredClose]:
        """Les `limit` clôtures D1 les plus récentes de chaque symbole, dans l'historique et dans la
        série `live_series`, en une seule lecture ; triées par symbole puis dans le temps.

        `historical_before` arrête l'historique à cet instant (le rejeu ne montre pas l'avenir).
        """
        query = text(
            """
            SELECT wanted.symbol, latest.open_time, latest.close, kinds.series, latest.source
            FROM unnest(CAST(:symbols AS text[])) AS wanted(symbol)
            CROSS JOIN unnest(ARRAY['HISTORICAL', CAST(:live_series AS text)]) AS kinds(series)
            CROSS JOIN LATERAL (
                SELECT open_time, close, source
                FROM candles
                WHERE symbol = wanted.symbol
                  AND timeframe = 'D1'
                  AND series = kinds.series
                  AND (kinds.series <> 'HISTORICAL'
                       OR CAST(:before AS timestamptz) IS NULL
                       OR open_time < :before)
                ORDER BY open_time DESC
                LIMIT :limit
            ) AS latest
            ORDER BY wanted.symbol, latest.open_time
            """
        )
        parameters = {
            "symbols": list(symbols),
            "live_series": live_series.value,
            "before": historical_before,
            "limit": limit,
        }
        with self.engine.connect() as connection:
            rows = connection.execute(query, parameters).mappings().all()
        return [
            StoredClose(
                symbol=row["symbol"],
                open_time=row["open_time"],
                close=float(row["close"]),
                series=CandleSeries(row["series"]),
                source=row["source"],
            )
            for row in rows
        ]

    def load_recent_closes(
        self, symbols: Sequence[str], timeframe: Timeframe, series: CandleSeries, limit: int
    ) -> list[StoredClose]:
        """Les `limit` clôtures les plus récentes de chaque symbole dans une série et une unité de
        temps, en une seule lecture ; triées par symbole puis dans le temps (courbes miniatures)."""
        query = text(
            """
            SELECT wanted.symbol, latest.open_time, latest.close, latest.source
            FROM unnest(CAST(:symbols AS text[])) AS wanted(symbol)
            CROSS JOIN LATERAL (
                SELECT open_time, close, source
                FROM candles
                WHERE symbol = wanted.symbol AND timeframe = :timeframe AND series = :series
                ORDER BY open_time DESC
                LIMIT :limit
            ) AS latest
            ORDER BY wanted.symbol, latest.open_time
            """
        )
        parameters = {
            "symbols": list(symbols),
            "timeframe": timeframe.value,
            "series": series.value,
            "limit": limit,
        }
        with self.engine.connect() as connection:
            rows = connection.execute(query, parameters).mappings().all()
        return [
            StoredClose(
                symbol=row["symbol"],
                open_time=row["open_time"],
                close=float(row["close"]),
                series=series,
                source=row["source"],
            )
            for row in rows
        ]

    def history_ranges(self) -> dict[str, HistoryRange]:
        """Première et dernière journée d'historique de chaque instrument, tenues à jour à
        l'écriture de l'historique (migration 0027) : aucune bougie n'est relue."""
        query = text(
            """
            SELECT symbol, first_day, last_day, source, sessions, updated_at,
                   source = :synthetic AS is_synthetic
            FROM history_ranges
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"synthetic": SYNTHETIC_SOURCE}).mappings().all()
        return {row["symbol"]: HistoryRange(**row) for row in rows}

    def last_live_days(self) -> dict[str, date]:
        """La dernière séance terminée du fil des prix réels (série REAL, D1) de chaque instrument :
        un historique n'est en retard que si l'instrument cote encore (EXT-242)."""
        query = text(
            """
            SELECT symbol, max(open_time)::date AS last_day FROM candles
            WHERE timeframe = 'D1' AND series = 'REAL' AND open_time < date_trunc('day', now())
            GROUP BY symbol
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings().all()
        return {row["symbol"]: row["last_day"] for row in rows}

    def history_range_of(self, symbol: str) -> HistoryRange | None:
        """Première et dernière journée d'historique d'un instrument (migration 0027)."""
        query = text(
            """
            SELECT symbol, first_day, last_day, source, sessions, updated_at,
                   source = :synthetic AS is_synthetic
            FROM history_ranges
            WHERE symbol = :symbol
            """
        )
        with self.engine.connect() as connection:
            row = (
                connection.execute(query, {"symbol": symbol, "synthetic": SYNTHETIC_SOURCE})
                .mappings()
                .one_or_none()
            )
        return None if row is None else HistoryRange(**row)

    def daily_history_between(
        self, first_day: date, last_day: date
    ) -> dict[str, dict[date, Candle]]:
        """Bougies journalières de l'historique de `first_day` à `last_day` inclus, par symbole et
        par jour (une fenêtre du rejeu, ADR-016 D11)."""
        query = text(
            """
            SELECT symbol, open_time, open, high, low, close, volume
            FROM candles
            WHERE timeframe = 'D1' AND series = 'HISTORICAL'
              AND open_time >= :first_day AND open_time < :after_last_day
            ORDER BY symbol, open_time
            """
        )
        parameters = {"first_day": first_day, "after_last_day": last_day + timedelta(days=1)}
        history: dict[str, dict[date, Candle]] = {}
        with self.engine.connect() as connection:
            for row in connection.execute(query, parameters).mappings():
                candle = Candle(
                    open_time=row["open_time"],
                    open=without_trailing_zeros(Decimal(row["open"])),
                    high=without_trailing_zeros(Decimal(row["high"])),
                    low=without_trailing_zeros(Decimal(row["low"])),
                    close=without_trailing_zeros(Decimal(row["close"])),
                    volume=row["volume"],
                )
                history.setdefault(row["symbol"], {})[candle.open_time.date()] = candle
        return history

    def load_real_daily(self, first_day: date, last_day: date) -> list[StoredRealCandle]:
        """Bougies journalières d'historique d'une source réelle (jamais synthétique), de
        `first_day` à `last_day` inclus, dans l'ordre des symboles puis du temps (ADR-017)."""
        query = text(
            """
            SELECT symbol, open_time, open, high, low, close, volume, source
            FROM candles
            WHERE timeframe = 'D1' AND series = 'HISTORICAL' AND source <> :synthetic
              AND open_time >= :first_day AND open_time < :after_last_day
            ORDER BY symbol, open_time
            """
        )
        parameters = {
            "synthetic": SYNTHETIC_SOURCE,
            "first_day": first_day,
            "after_last_day": last_day + timedelta(days=1),
        }
        with self.engine.connect() as connection:
            return [
                StoredRealCandle(
                    symbol=row["symbol"],
                    candle=Candle(
                        open_time=row["open_time"],
                        open=without_trailing_zeros(Decimal(row["open"])),
                        high=without_trailing_zeros(Decimal(row["high"])),
                        low=without_trailing_zeros(Decimal(row["low"])),
                        close=without_trailing_zeros(Decimal(row["close"])),
                        volume=row["volume"],
                    ),
                    source=row["source"],
                )
                for row in connection.execute(query, parameters).mappings()
            ]

    def last_history_days(self) -> dict[str, date]:
        """Dernière journée d'historique de chaque instrument (fin du rejeu)."""
        query = text(
            """
            SELECT symbol, max(open_time) AS last_open
            FROM candles WHERE timeframe = 'D1' AND series = 'HISTORICAL'
            GROUP BY symbol
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings()
            return {row["symbol"]: row["last_open"].date() for row in rows}

    def purge_series(self, series: CandleSeries) -> int:
        """Supprime toute une série (un nouveau rejeu repart d'une série REPLAY vide)."""
        with self.engine.begin() as connection:
            result = connection.execute(
                text("DELETE FROM candles WHERE series = :series"), {"series": series.value}
            )
        return result.rowcount

    def last_real_quotes(self, symbols: Sequence[str], now: datetime) -> dict[str, Quote]:
        """Le dernier vrai cours connu de chaque instrument, quand Redis n'en a plus (EXT-56) : la
        dernière journée réelle (fil différé, historique de Yahoo, prix calculés des obligations),
        datée par la dernière minute réelle du fil si elle est du même jour. Jamais un prix
        simulé."""
        if not symbols:
            return {}
        query = text(
            """
            SELECT s.symbol, days.open_time, days.open, days.high, days.low, days.close,
                   days.volume, days.source, previous.close AS previous_close,
                   minute.open_time AS minute_time
            FROM unnest(CAST(:symbols AS text[])) AS s(symbol)
            CROSS JOIN LATERAL (
                SELECT open_time, open, high, low, close, volume, source FROM candles
                WHERE symbol = s.symbol AND timeframe = 'D1' AND series IN ('REAL', 'HISTORICAL')
                  AND source IN ('REAL_DELAYED', 'COMPUTED_FROM_CURVE', 'YAHOO_FINANCE')
                ORDER BY open_time DESC, series DESC LIMIT 1
            ) AS days
            LEFT JOIN LATERAL (
                SELECT close FROM candles
                WHERE symbol = s.symbol AND timeframe = 'D1' AND series IN ('REAL', 'HISTORICAL')
                  AND source IN ('REAL_DELAYED', 'COMPUTED_FROM_CURVE', 'YAHOO_FINANCE')
                  AND open_time < days.open_time
                ORDER BY open_time DESC LIMIT 1
            ) AS previous ON true
            LEFT JOIN LATERAL (
                SELECT open_time FROM candles
                WHERE symbol = s.symbol AND timeframe = 'M1' AND series = 'REAL'
                  AND source IN ('REAL_DELAYED', 'COMPUTED_FROM_CURVE')
                ORDER BY open_time DESC LIMIT 1
            ) AS minute ON true
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"symbols": list(symbols)}).mappings().all()
        quotes: dict[str, Quote] = {}
        for row in rows:
            day = row["open_time"]
            minute = row["minute_time"]
            close = Decimal(row["close"])
            quotes[row["symbol"]] = Quote(
                symbol=row["symbol"],
                price=close,
                session=SessionStatistics(
                    previous_close=(
                        close if row["previous_close"] is None else Decimal(row["previous_close"])
                    ),
                    open=Decimal(row["open"]),
                    high=Decimal(row["high"]),
                    low=Decimal(row["low"]),
                    volume=int(row["volume"]),
                ),
                sequence=0,
                generated_at=now,
                source=(
                    DataSource.COMPUTED_FROM_CURVE
                    if row["source"] == DataSource.COMPUTED_FROM_CURVE.value
                    else DataSource.REAL_DELAYED
                ),
                quoted_at=minute if minute is not None and minute >= day else day,
            )
        return quotes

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

    def prepare_upcoming_months(self, now: datetime) -> int:
        """Crée d'avance les partitions mensuelles des bougies (ADR-018 D2) ; renvoie le nombre de
        partitions créées (zéro quand elles existent déjà)."""
        with self.engine.begin() as connection:
            created = connection.execute(
                text("SELECT market.extend_monthly_partitions(:through)"),
                {"through": last_month_to_prepare(now)},
            ).scalar_one()
        return int(created)

    def purge_live(self, now: datetime) -> int:
        """Supprime les bougies en direct trop anciennes, du mode Simulé (LIVE) comme du Réel
        différé (REAL) : M1 après 7 jours, M5 après 60 jours, H1 après 2 ans."""
        deleted = 0
        with self.engine.begin() as connection:
            for timeframe, retention in LIVE_RETENTION.items():
                result = connection.execute(
                    text(
                        """
                        DELETE FROM candles
                        WHERE series IN ('LIVE', 'REAL') AND timeframe = :timeframe
                          AND open_time < :limit
                        """
                    ),
                    {"timeframe": timeframe, "limit": now - retention},
                )
                deleted += result.rowcount
        return deleted


def _history_range(symbol: str, candles: Sequence[Candle], source: str) -> dict[str, object]:
    """Bornes d'un historique journalier, en jours UTC, comme `open_time::date` en base."""
    days = [candle.open_time.astimezone(UTC).date() for candle in candles]
    return {
        "symbol": symbol,
        "first_day": min(days),
        "last_day": max(days),
        "source": source,
        "sessions": len(days),
    }
