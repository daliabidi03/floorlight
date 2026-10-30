"""Partitions de la table des bougies (ADR-018 D2), sur un vrai PostgreSQL migré.

Les essais qui écrivent ou créent des partitions le font dans une transaction annulée : la base
partagée par les tests reste telle quelle.
"""

from collections.abc import Iterator
from datetime import UTC, datetime

import pytest
from sqlalchemy import Connection, Engine, text

from app.domain.monthly_partitions import last_month_to_prepare
from app.services.candle_repository import SYNTHETIC_SOURCE, CandleRepository

YEARLY_ARCHIVE = range(2007, 2026)


def _partitions(connection: Connection, table: str) -> list[str]:
    rows = connection.execute(
        text(
            """
            SELECT child.relname FROM pg_inherits
            JOIN pg_class child ON child.oid = pg_inherits.inhrelid
            WHERE pg_inherits.inhparent = CAST(:table AS regclass)
            ORDER BY child.relname
            """
        ),
        {"table": table},
    )
    return list(rows.scalars())


@pytest.fixture
def rolled_back(database_engine: Engine) -> Iterator[Connection]:
    with database_engine.connect() as connection:
        transaction = connection.begin()
        try:
            yield connection
        finally:
            transaction.rollback()


def test_candles_have_an_archive_a_partition_per_year_then_per_month(
    database_engine: Engine,
) -> None:
    now = datetime.now(UTC)
    with database_engine.connect() as connection:
        kind = connection.execute(
            text("SELECT relkind::text FROM pg_class WHERE oid = 'market.candles'::regclass")
        ).scalar_one()
        partitions = _partitions(connection, "market.candles")

    assert kind == "p"
    assert "candles_before_2007" in partitions
    assert all(f"candles_{year}" in partitions for year in YEARLY_ARCHIVE)
    assert "candles_2026_01" in partitions
    assert f"candles_{now:%Y_%m}" in partitions
    assert f"candles_{last_month_to_prepare(now):%Y_%m}" in partitions
    assert "candles_default" in partitions


@pytest.mark.parametrize(
    ("open_time", "partition"),
    [
        (datetime(1999, 6, 1, tzinfo=UTC), "candles_before_2007"),
        (datetime(2019, 3, 15, tzinfo=UTC), "candles_2019"),
        (datetime(2026, 2, 27, 23, 59, tzinfo=UTC), "candles_2026_02"),
    ],
)
def test_a_candle_lands_in_the_partition_of_its_period(
    rolled_back: Connection, open_time: datetime, partition: str
) -> None:
    rolled_back.execute(
        text(
            """
            INSERT INTO market.candles (symbol, timeframe, series, open_time, open, high, low,
                                        close, volume, source)
            VALUES ('AAPL', 'D1', 'HISTORICAL', :open_time, 10, 11, 9, 10.5, 100, :source)
            """
        ),
        {"open_time": open_time, "source": SYNTHETIC_SOURCE},
    )

    stored_in = rolled_back.execute(
        text(
            "SELECT (SELECT relname FROM pg_class WHERE oid = candles.tableoid) "
            "FROM market.candles "
            "WHERE symbol = 'AAPL' AND series = 'HISTORICAL' AND open_time = :open_time"
        ),
        {"open_time": open_time},
    ).scalar_one()
    assert stored_in == partition


def test_preparing_the_upcoming_months_again_creates_nothing(
    database_engine: Engine, rolled_back: Connection
) -> None:
    now = datetime.now(UTC)
    repository = CandleRepository(database_engine)
    repository.prepare_upcoming_months(now)

    assert repository.prepare_upcoming_months(now) == 0
    # Six mois d'avance au lieu de trois : trois partitions de plus, une seule fois
    three_months_ahead = last_month_to_prepare(now)
    six_months_ahead = last_month_to_prepare(
        datetime(three_months_ahead.year, three_months_ahead.month, 1, tzinfo=UTC)
    )
    extend = text("SELECT market.extend_monthly_partitions(:through)")
    assert rolled_back.execute(extend, {"through": six_months_ahead}).scalar_one() == 3
    assert rolled_back.execute(extend, {"through": six_months_ahead}).scalar_one() == 0


def test_a_month_already_in_the_default_partition_stays_there(rolled_back: Connection) -> None:
    rolled_back.execute(
        text(
            "CREATE TABLE market.partition_probe (at timestamptz NOT NULL) PARTITION BY RANGE (at)"
        )
    )
    rolled_back.execute(
        text(
            "CREATE TABLE market.partition_probe_default "
            "PARTITION OF market.partition_probe DEFAULT"
        )
    )
    rolled_back.execute(
        text("INSERT INTO market.partition_probe VALUES ('2030-05-10 12:00:00+00')")
    )

    created = rolled_back.execute(
        text(
            "SELECT market.create_monthly_partitions('market.partition_probe', "
            "DATE '2030-04-01', DATE '2030-06-01')"
        )
    ).scalar_one()

    # Avril et juin sont créés ; mai reste dans la partition par défaut, avec sa ligne
    assert created == 2
    assert _partitions(rolled_back, "market.partition_probe") == [
        "partition_probe_2030_04",
        "partition_probe_2030_06",
        "partition_probe_default",
    ]
    assert (
        rolled_back.execute(
            text(
                "SELECT (SELECT relname FROM pg_class WHERE oid = partition_probe.tableoid) "
                "FROM market.partition_probe"
            )
        ).scalar_one()
        == "partition_probe_default"
    )
