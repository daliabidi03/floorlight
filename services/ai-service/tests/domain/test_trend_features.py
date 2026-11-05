"""Variables de la prédiction de tendance (F-AI-01) : calculs à la main et absence de fuite."""

import math
from datetime import date, timedelta

import numpy as np
from hypothesis import given, settings
from hypothesis import strategies as st

from app.domain.sentiment import DailySentiment
from app.domain.trend_features import (
    ALL_FEATURE_NAMES,
    FEATURE_NAMES,
    HORIZON_SESSIONS,
    WARM_UP,
    build_dataset,
    features_of_day,
    with_sentiment,
)

SESSIONS = 80


def days(count: int) -> list[str]:
    return [f"jour-{index:03d}" for index in range(count)]


def test_a_steady_rise_gives_hand_computed_features() -> None:
    # Clôtures 100 · 1,01^t : chaque rendement quotidien vaut ln(1,01), la volatilité est nulle
    closes = [100 * 1.01**index for index in range(SESSIONS)]
    volumes = [1_000.0] * SESSIONS
    today = 60
    values = dict(
        zip(FEATURE_NAMES, features_of_day(np.array(closes), np.array(volumes), today), strict=True)
    )

    assert math.isclose(values["rendement_1j"], math.log(1.01))
    assert math.isclose(values["rendement_5j"], 5 * math.log(1.01))
    assert math.isclose(values["rendement_20j"], 20 * math.log(1.01))
    assert math.isclose(values["volatilite_20j"], 0.0, abs_tol=1e-12)
    # Aucune baisse sur 14 séances : RSI de 100
    assert values["rsi_14"] == 100.0
    # Moyenne de 20 clôtures géométriques : 100·1,01^41 · (1,01^20 - 1) / (20 · 0,01)
    mean_20 = 100 * 1.01**41 * (1.01**20 - 1) / (20 * 0.01)
    assert math.isclose(values["ecart_moyenne_20j"], closes[today] / mean_20 - 1)
    assert values["volume_relatif_20j"] == 1.0


def test_targets_are_the_next_five_sessions_and_unknown_at_the_end() -> None:
    closes = [100 * 1.01**index for index in range(SESSIONS)]
    dataset = build_dataset(days(SESSIONS), closes, [0.0] * SESSIONS)

    assert dataset.features.shape == (SESSIONS - WARM_UP, len(FEATURE_NAMES))
    assert dataset.days[0] == f"jour-{WARM_UP:03d}"
    assert math.isclose(dataset.targets[0], HORIZON_SESSIONS * math.log(1.01))
    # Les 5 derniers jours n'ont pas encore leur cible
    assert np.isnan(dataset.targets[-HORIZON_SESSIONS:]).all()
    assert not np.isnan(dataset.targets[:-HORIZON_SESSIONS]).any()
    # Sans volume publié (devises), la variable reste neutre
    assert (dataset.features[:, FEATURE_NAMES.index("volume_relatif_20j")] == 1.0).all()


@settings(max_examples=40, deadline=None)
@given(
    st.lists(st.floats(min_value=10, max_value=1_000), min_size=SESSIONS, max_size=SESSIONS),
    st.integers(min_value=WARM_UP, max_value=SESSIONS - 2),
    st.floats(min_value=10, max_value=1_000),
)
def test_no_feature_reads_the_future(closes: list[float], today: int, changed: float) -> None:
    """Changer une clôture après le jour t ne change aucune variable du jour t (pas de fuite)."""
    volumes = [1_000.0 + index for index in range(SESSIONS)]
    before = build_dataset(days(SESSIONS), closes, volumes)
    future = list(closes)
    future[today + 1] = changed
    after = build_dataset(days(SESSIONS), future, volumes)

    row = today - WARM_UP
    np.testing.assert_array_equal(before.features[: row + 1], after.features[: row + 1])
    np.testing.assert_array_equal(before.daily_returns[: row + 1], after.daily_returns[: row + 1])


def test_sentiment_columns_follow_the_sessions_and_leave_the_other_variables_alone() -> None:
    start = date(2026, 1, 1)
    sessions = [(start + timedelta(days=index)).isoformat() for index in range(SESSIONS)]
    closes = [100.0 + index for index in range(SESSIONS)]
    plain = build_dataset(sessions, closes, [1000.0] * SESSIONS)
    news_day = start + timedelta(days=WARM_UP + 2)

    dataset = with_sentiment(
        plain,
        [DailySentiment(news_day, 0.5, 2, 2, 0, 0)],
        [DailySentiment(news_day, -0.25, 8, 0, 0, 8)],
    )

    assert (plain.sentiments == 0).all()
    assert (dataset.features == plain.features).all()
    assert dataset.all_features().shape == (len(plain.days), len(ALL_FEATURE_NAMES))
    # Le titre compte à partir de la séance suivante, et pendant 7 jours
    assert dataset.sentiments[:3].tolist() == [[0.0, 0.0]] * 3
    assert dataset.sentiments[3].tolist() == [0.5, -0.25]
    assert dataset.sentiments[9].tolist() == [0.5, -0.25]
    assert dataset.sentiments[10].tolist() == [0.0, 0.0]


def test_a_few_titles_do_not_make_a_market_sentiment() -> None:
    start = date(2026, 1, 1)
    sessions = [(start + timedelta(days=index)).isoformat() for index in range(SESSIONS)]
    plain = build_dataset(sessions, [100.0 + index for index in range(SESSIONS)], [1.0] * SESSIONS)
    news_day = start + timedelta(days=WARM_UP + 2)
    one_title = [DailySentiment(news_day, 0.9, 1, 1, 0, 0)]

    dataset = with_sentiment(plain, one_title, one_title)

    # Un titre vaut pour son actif, pas pour tout le marché
    assert dataset.sentiments[3].tolist() == [0.9, 0.0]
