"""Quand le fil des prix se reconstruit-il ? Réglages changés, ou paramètres hors rejeu."""

from datetime import UTC, datetime

from app.domain.engine_settings import EngineSettings, MarketMode, SettingsVersions

SIMULATED = EngineSettings(
    mode=MarketMode.SIMULATED,
    tick_interval_ms=1000,
    is_session_schedule_enforced=True,
    replay_speed=60,
    replay_start_date=None,
    version=4,
    updated_at=datetime(2026, 10, 28, tzinfo=UTC),
    parameters_version=7,
)


def test_unchanged_versions_keep_the_feed() -> None:
    assert not SIMULATED.is_outdated_by(SettingsVersions(settings=4, parameters=7))


def test_a_new_mode_or_replay_setting_rebuilds_the_feed() -> None:
    assert SIMULATED.is_outdated_by(SettingsVersions(settings=5, parameters=7))


def test_a_new_volatility_rebuilds_a_simulated_feed() -> None:
    assert SIMULATED.is_outdated_by(SettingsVersions(settings=4, parameters=8))


def test_a_replay_ignores_model_parameters_and_keeps_its_position() -> None:
    replay = EngineSettings(
        mode=MarketMode.HISTORICAL_REPLAY,
        tick_interval_ms=1000,
        is_session_schedule_enforced=True,
        replay_speed=60,
        replay_start_date=None,
        version=4,
        updated_at=datetime(2026, 10, 28, tzinfo=UTC),
        parameters_version=7,
    )

    assert not replay.is_outdated_by(SettingsVersions(settings=4, parameters=8))
