"""L'état d'une source : à jour, en retard, jamais relevée, import ponctuel, calcul interne."""

from datetime import UTC, datetime, timedelta

import pytest

from app.services.data_source_admin_service import SourceState, source_state

NOW = datetime(2026, 11, 6, 12, tzinfo=UTC)


@pytest.mark.parametrize(
    ("code", "kind", "age", "state"),
    [
        ("SIMULATED", "MODEL", None, SourceState.INTERNAL),
        ("FLOORLIGHT_EDITORIAL", "EDITORIAL", timedelta(days=30), SourceState.INTERNAL),
        ("NATURAL_EARTH", "DATASET", None, SourceState.IMPORT),
        ("SEC_EDGAR", "DATASET", timedelta(days=30), SourceState.IMPORT),
        ("BBC_RSS", "RSS", timedelta(minutes=30), SourceState.UP_TO_DATE),
        ("BBC_RSS", "RSS", timedelta(hours=3), SourceState.LATE),
        ("BBC_RSS", "RSS", None, SourceState.NEVER),
        ("FOMC_CALENDAR", "DATASET", timedelta(hours=30), SourceState.UP_TO_DATE),
        ("FOMC_CALENDAR", "DATASET", timedelta(days=3), SourceState.LATE),
        ("BCT_RATES", "PROVIDER", timedelta(days=1), SourceState.UP_TO_DATE),
        ("WORLD_BANK_WDI", "MACRO", timedelta(days=9), SourceState.LATE),
    ],
)
def test_the_state_of_a_source(
    code: str, kind: str, age: timedelta | None, state: SourceState
) -> None:
    retrieved_at = None if age is None else NOW - age

    assert source_state(code, kind, retrieved_at, NOW) is state
