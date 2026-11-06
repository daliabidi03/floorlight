"""Isolation Forest en fenêtre glissante (F-AI-08) : détection, explication, absence de fuite."""

import numpy as np

from app.domain.market_signals import zscore_anomalies
from app.domain.trend_features import FEATURE_NAMES, build_dataset
from app.ml.anomaly_detection import MIN_TRAIN_ROWS, detect_anomalies
from app.services.market_signal_service import ANOMALY_SEED

SESSIONS = 600
SHOCK_DAY = 500


def calm_series(sessions: int = SESSIONS) -> tuple[list[str], list[float], list[float]]:
    generator = np.random.default_rng(11)
    closes = 100 * np.exp(np.cumsum(generator.normal(0.0003, 0.01, sessions)))
    volumes = generator.normal(1_000_000, 80_000, sessions)
    return [f"jour-{index:03d}" for index in range(sessions)], list(closes), list(volumes)


def with_shock() -> tuple[list[str], list[float], list[float]]:
    days, closes, volumes = calm_series()
    shocked = [close * 0.8 if index >= SHOCK_DAY else close for index, close in enumerate(closes)]
    volumes[SHOCK_DAY] *= 4
    return days, shocked, volumes


def test_the_forest_finds_a_crash_and_explains_it_by_its_return() -> None:
    days, closes, volumes = with_shock()

    detection = detect_anomalies(build_dataset(days, closes, volumes), ANOMALY_SEED)

    found = {anomaly.day: anomaly for anomaly in detection.anomalies}
    shock = found[days[SHOCK_DAY]]
    assert shock.score > 0
    ranked = sorted(shock.contributions, key=lambda item: item.contribution)
    assert ranked[0].feature in {"rendement_1j", "rendement_5j", "volume_relatif_20j"}
    assert ranked[0].contribution < 0
    assert [item.feature for item in shock.contributions] == list(FEATURE_NAMES)


def test_lime_checks_every_session_the_forest_flags() -> None:
    days, closes, volumes = with_shock()

    detection = detect_anomalies(build_dataset(days, closes, volumes), ANOMALY_SEED)

    assert all(set(item.lime_weights) == set(FEATURE_NAMES) for item in detection.anomalies)


def test_shap_values_add_up_to_the_expected_isolation_depth() -> None:
    days, closes, volumes = with_shock()
    dataset = build_dataset(days, closes, volumes)

    detection = detect_anomalies(dataset, ANOMALY_SEED)

    anomaly = detection.anomalies[0]
    total = anomaly.base_value + sum(item.contribution for item in anomaly.contributions)
    # Une séance anormale s'isole en moins de coupes qu'une séance moyenne
    assert 0 < total < anomaly.base_value


def test_a_calm_series_flags_few_sessions() -> None:
    days, closes, volumes = calm_series()

    detection = detect_anomalies(build_dataset(days, closes, volumes), ANOMALY_SEED)

    assert len(detection.tested_rows) == SESSIONS - 50 - MIN_TRAIN_ROWS - 1
    assert len(detection.anomalies) / len(detection.tested_rows) < 0.08


def test_the_same_seed_gives_the_same_anomalies() -> None:
    days, closes, volumes = with_shock()
    dataset = build_dataset(days, closes, volumes)

    first = detect_anomalies(dataset, ANOMALY_SEED)
    second = detect_anomalies(dataset, ANOMALY_SEED)

    assert first == second


def test_changing_the_future_changes_no_past_anomaly() -> None:
    days, closes, volumes = with_shock()
    cut = 530
    changed = closes[:cut] + [close * 1.7 for close in closes[cut:]]

    before = detect_anomalies(build_dataset(days, closes, volumes), ANOMALY_SEED)
    after = detect_anomalies(build_dataset(days, changed, volumes), ANOMALY_SEED)

    past = [anomaly for anomaly in before.anomalies if anomaly.day < days[cut]]
    assert days[SHOCK_DAY] in {anomaly.day for anomaly in past}
    assert past == [anomaly for anomaly in after.anomalies if anomaly.day < days[cut]]


def test_the_reference_also_sees_the_crash() -> None:
    days, closes, _ = with_shock()

    assert days[SHOCK_DAY] in {anomaly.day for anomaly in zscore_anomalies(days, closes)}


def test_a_short_history_tests_nothing() -> None:
    days, closes, volumes = calm_series(200)

    detection = detect_anomalies(build_dataset(days, closes, volumes), ANOMALY_SEED)

    assert detection.tested_rows == []
    assert detection.anomalies == []
