"""Trois familles de modèles, jugées sur une crise qu'elles n'ont jamais vue (ST-MDL-07)."""

import pandas as pd
import pytest

from app.ml.reference_satellite import read_macro, read_panel
from app.ml.stress_models import (
    FEATURES,
    LAST_TEST_YEAR,
    LAST_TRAINING_YEAR,
    LINEAR,
    NAIVE,
    NEURAL_NETWORK,
    RANDOM_FOREST,
    TARGETS,
    build_dataset,
    compare_models,
    split_on_crisis,
)

SEED = 11


def dataset() -> pd.DataFrame:
    return build_dataset(read_panel(), read_macro())


def test_the_training_stops_before_the_crisis() -> None:
    split = split_on_crisis(dataset())

    assert split.train["year"].max() == LAST_TRAINING_YEAR
    assert split.test["year"].min() == LAST_TRAINING_YEAR + 1
    assert split.test["year"].max() == LAST_TEST_YEAR


def test_a_bank_is_only_described_by_the_year_before() -> None:
    table = dataset()
    row = table[(table["year"] == 2009)].iloc[0]
    before = read_panel()
    previous = before[(before["cert"] == row["cert"]) & (before["year"] == 2008)].iloc[0]

    assert row["npl_before"] == previous["npl_percent"]
    assert row["npl_change"] == pytest.approx(row["npl_percent"] - previous["npl_percent"])


def test_a_gap_in_the_history_of_a_bank_gives_no_line() -> None:
    table = dataset()

    assert (table["previous_year"] == table["year"] - 1).all()


def test_a_change_in_the_crisis_touches_no_training_row() -> None:
    table = dataset()
    changed = table.copy()
    changed.loc[changed["year"] > LAST_TRAINING_YEAR, "npl_change"] = 99.0

    assert split_on_crisis(table).train.equals(split_on_crisis(changed).train)


class TestComparison:
    def test_each_target_compares_three_families_to_the_reference(self) -> None:
        _, targets = compare_models(dataset(), SEED)

        assert [item.target for item in targets] == list(TARGETS)
        for target in targets:
            assert {item.family for item in target.scores} == {
                NAIVE,
                LINEAR,
                RANDOM_FOREST,
                NEURAL_NETWORK,
            }
            rmses = [item.rmse for item in target.scores]
            assert rmses == sorted(rmses)

    def test_the_measures_are_consistent(self) -> None:
        _, targets = compare_models(dataset(), SEED)

        for score in targets[0].scores:
            assert score.mae <= score.rmse

    def test_the_reference_has_nothing_to_explain_when_it_predicts_zero(self) -> None:
        _, targets = compare_models(dataset(), SEED)

        naive = next(item for item in targets[0].scores if item.family == NAIVE)
        assert naive.r2 < 0.05

    def test_shap_ranks_every_variable(self) -> None:
        _, targets = compare_models(dataset(), SEED)

        assert {item.feature for item in targets[0].importance} == set(FEATURES)

    def test_the_same_seed_gives_the_same_scores(self) -> None:
        first = compare_models(dataset(), SEED)[1]
        second = compare_models(dataset(), SEED)[1]

        assert first == second
