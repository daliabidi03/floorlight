"""Prolongement quotidien de l'historique réel sur une vraie base (EXT-242, A.2 n° 1) : l'import
du 30/12/2022, puis un passage le mercredi 04/01/2023 ajoute les séances terminées depuis."""

import json
from collections.abc import Iterator
from dataclasses import replace
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import httpx2
import pytest
from redis import Redis
from sqlalchemy import Engine, text

from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.history_extension import ExtensionReport, HistoryExtension
from app.services.history_import import import_history
from app.services.history_service import ensure_history
from app.services.official_curve_repository import OfficialCurveRepository
from app.workers.history_status import HISTORY_STATUS_KEY, publish_history_status
from tests.integration.test_history_import_integration import (
    downloaded,  # noqa: F401 (fixture du dossier téléchargé, partagée)
    history,
    yahoo_chart,
)

PASSAGE = datetime(2023, 1, 4, 12, tzinfo=UTC)
# 08:00 UTC = 09:00 à Paris : 29 et 30/12/2022, 2, 3 et 4/01/2023
AIRBUS_ROWS = [
    (1672300800, 111.0, 112.4, 110.6, 112.1),
    (1672387200, 112.1, 112.9, 110.8, 111.0),
    (1672646400, 111.0, 113.0, 110.5, 112.5),
    (1672732800, 112.5, 114.0, 112.0, 113.8),
    (1672819200, 113.8, 114.2, 113.1, 113.9),
]
NEW_CURVE_DAYS = [date(2022, 12, 30), date(2023, 1, 2), date(2023, 1, 3)]


class FakeCharts:
    """Yahoo répond pour Airbus et refuse la livre sterling."""

    def __init__(self, tickers: dict[str, str]) -> None:
        self.symbol_of = {ticker: symbol for symbol, ticker in tickers.items()}
        self.asked: list[tuple[str, date]] = []

    def chart(self, ticker: str, since: date, until: datetime) -> dict[str, Any]:
        symbol = self.symbol_of[ticker]
        self.asked.append((symbol, since))
        if symbol == "AIR":
            document: dict[str, Any] = json.loads(yahoo_chart("Europe/Paris", AIRBUS_ROWS))
            return document
        raise httpx2.HTTPError("Yahoo indisponible")


@pytest.fixture(scope="module")
def extended(
    database_engine: Engine,
    downloaded: Path,  # noqa: F811
) -> Iterator[tuple[ExtensionReport, FakeCharts]]:
    ensure_history(database_engine, date(2026, 10, 27))
    import_history(database_engine, downloaded)
    # Les courbes officielles relevées après l'import, comme le fait le collecteur chaque jour
    curves = OfficialCurveRepository(database_engine)
    for curve in ("US_TREASURY", "ECB_YIELD_CURVE", "BUNDESBANK_YIELD_CURVE"):
        latest = curves.latest(curve)[0]
        curves.save([replace(latest, day=day, retrieved_at=PASSAGE) for day in NEW_CURVE_DAYS])
    charts = FakeCharts(CatalogueRepository(database_engine).history_symbols())
    report = HistoryExtension(database_engine, charts, lambda: PASSAGE).run()
    yield report, charts
    # Les courbes ajoutées ici ne restent pas : l'import, testé à part, lit les dernières courbes
    with database_engine.begin() as connection:
        connection.execute(
            text(
                "DELETE FROM official_curves "
                "WHERE curve_date = ANY(:days) AND retrieved_at = :retrieved_at"
            ),
            {"days": NEW_CURVE_DAYS, "retrieved_at": PASSAGE},
        )


def test_finished_yahoo_sessions_are_added_after_the_last_known_day(
    extended: tuple[ExtensionReport, FakeCharts], database_engine: Engine
) -> None:
    report, charts = extended
    days = [day for day, _, _ in history(database_engine, "AIR")]
    # Importé jusqu'au 29/12 ; le 04/01, jour du passage, n'est pas fini
    assert days[-4:] == [
        date(2022, 12, 29),
        date(2022, 12, 30),
        date(2023, 1, 2),
        date(2023, 1, 3),
    ]
    assert report.added["AIR"] == 3
    # Lu depuis quelques jours avant la dernière journée connue (29/12), et sa source reste Yahoo
    assert ("AIR", date(2022, 12, 24)) in charts.asked
    assert {source for _, _, source in history(database_engine, "AIR")} == {"YAHOO_FINANCE"}
    extent = CandleRepository(database_engine).history_range_of("AIR")
    assert extent is not None and extent.last_day == date(2023, 1, 3)


def test_a_source_that_fails_keeps_its_history_and_is_reported(
    extended: tuple[ExtensionReport, FakeCharts], database_engine: Engine
) -> None:
    report, _ = extended
    assert "GBPUSD" in report.failed
    extent = CandleRepository(database_engine).history_range_of("GBPUSD")
    assert extent is not None and extent.last_day == date(2022, 12, 29)


def test_bonds_are_extended_on_the_official_curves_of_the_new_days(
    extended: tuple[ExtensionReport, FakeCharts], database_engine: Engine
) -> None:
    bund = history(database_engine, "BUND-2035")
    assert [day for day, _, _ in bund][-3:] == NEW_CURVE_DAYS
    assert {source for _, _, source in bund} == {"COMPUTED_FROM_CURVE"}


def test_a_second_passage_the_same_day_adds_nothing(
    extended: tuple[ExtensionReport, FakeCharts], database_engine: Engine
) -> None:
    charts = FakeCharts(CatalogueRepository(database_engine).history_symbols())
    again = HistoryExtension(database_engine, charts, lambda: PASSAGE).run()
    assert "AIR" not in again.added and "BUND-2035" not in again.added


def test_the_supervision_reads_which_histories_are_late(
    extended: tuple[ExtensionReport, FakeCharts], database_engine: Engine, redis_client: Redis
) -> None:
    # La livre sterling cote encore : le fil des prix a une séance du 03/01/2023 ; Airbus, à jour,
    # et un instrument sans séance plus récente (retiré de la cote) ne sont pas en retard
    with database_engine.begin() as connection:
        connection.execute(
            text(
                """
                INSERT INTO candles (symbol, timeframe, series, open_time, open, high, low, close,
                                     volume, source)
                VALUES ('GBPUSD', 'D1', 'REAL', '2023-01-03T00:00:00Z', 1.2, 1.21, 1.19, 1.2, 0,
                        'REAL_DELAYED')
                ON CONFLICT DO NOTHING
                """
            )
        )
    publish_history_status(redis_client, database_engine, PASSAGE)
    raw = redis_client.get(HISTORY_STATUS_KEY)
    assert raw is not None
    status = json.loads(raw)
    # Mercredi 04/01 : référence le mardi 03/01. La livre sterling, restée au 29/12/2022, a
    # 3 jours ouvrés de retard (30/12, 02/01, 03/01) : elle est signalée ; Airbus est à jour.
    assert status["referenceDay"] == "2023-01-03"
    assert status["late"] == 1
    assert status["oldestLastDay"] == "2022-12-29"
