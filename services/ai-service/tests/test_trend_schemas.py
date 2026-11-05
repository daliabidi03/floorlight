"""Contrat de la prédiction : chaque variable a son libellé et son unité, le sens suit un seuil."""

from app.domain.explanation_text import FEATURE_LABELS
from app.domain.trend_features import ALL_FEATURE_NAMES
from app.ml.trend_models import LABELS, NAIVE
from app.schemas.trend import FEATURE_UNITS, FLAT_THRESHOLD, METHODS, direction_of


def test_every_feature_has_a_label_and_a_unit() -> None:
    assert set(FEATURE_UNITS) == set(ALL_FEATURE_NAMES) == set(FEATURE_LABELS)


def test_every_learned_model_says_how_it_is_explained() -> None:
    assert set(LABELS) - {NAIVE} == set(METHODS)


def test_a_tiny_expected_change_says_no_direction() -> None:
    assert direction_of(FLAT_THRESHOLD * 2) == "UP"
    assert direction_of(-FLAT_THRESHOLD * 2) == "DOWN"
    assert direction_of(FLAT_THRESHOLD / 2) == "FLAT"
    assert direction_of(-FLAT_THRESHOLD / 2) == "FLAT"
