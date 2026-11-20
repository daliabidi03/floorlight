"""Le recalage face à l'EBA (F-ST-32) : poids positifs, jamais de banque jugée par un modèle qui
l'a vue, et le résultat publié tel quel."""

from dataclasses import replace

import pytest

from app.domain.eba_channels import BankChannels, Channel
from app.ml.eba_recalibration import (
    AblationKind,
    Scheme,
    fit_weights,
    out_of_fold,
    recalibrate,
)
from app.services.eba_catalogue import supervisory_recalibration

COUNTRIES = ("DE", "FR", "IT", "ES")


def bank(index: int, depletion: float | None = None) -> BankChannels:
    """Une banque fictive : la baisse de l'EBA suit exactement 1 + 0,5 x détail - 0,3 x résultat."""
    retail = float(index % 7)
    earnings = -float((index * 3) % 5)
    values = {channel: 0.0 for channel in Channel}
    values[Channel.RETAIL] = retail
    values[Channel.EARNINGS] = earnings
    values[Channel.CHAIN] = float(index % 3)
    truth = 1 + 0.5 * retail + 0.3 * earnings
    return BankChannels(
        lei=f"LEI{index:03d}",
        name=f"Banque {index}",
        country=COUNTRIES[index % len(COUNTRIES)],
        eba_depletion=truth if depletion is None else depletion,
        values=values,
    )


BANKS = [bank(index) for index in range(40)]
CHANNELS = tuple(Channel)


def test_an_exact_linear_link_is_found_and_predicted_out_of_sample() -> None:
    fit = fit_weights(BANKS, CHANNELS)
    assert fit.intercept == pytest.approx(1.0, abs=1e-6)
    assert fit.weights[Channel.RETAIL] == pytest.approx(0.5, abs=1e-6)
    assert fit.weights[Channel.EARNINGS] == pytest.approx(0.3, abs=1e-6)

    recalibration = recalibrate(BANKS)
    main = next(item for item in recalibration.schemes if item.scheme is Scheme.FIVE_FOLDS)
    assert main.after.mean_gap == pytest.approx(0.0, abs=1e-6)
    assert main.after.close_count == len(BANKS)


def test_no_weight_is_negative_even_when_the_data_would_like_it() -> None:
    # La baisse diminue avec le crédit aux ménages : le poids reste à zéro
    contrary = [replace(item, eba_depletion=5 - item.values[Channel.RETAIL]) for item in BANKS]
    fit = fit_weights(contrary, CHANNELS)
    assert all(weight >= 0 for weight in fit.weights.values())
    assert fit.weights[Channel.RETAIL] == 0.0


@pytest.mark.parametrize("scheme", [Scheme.FIVE_FOLDS, Scheme.ONE_BANK, Scheme.ONE_COUNTRY])
def test_a_bank_is_never_judged_by_a_model_that_saw_its_answer(scheme: Scheme) -> None:
    before = out_of_fold(BANKS, CHANNELS, scheme)
    # La réponse de l'EBA pour la banque 7 change du tout au tout
    changed = [bank(7, depletion=50.0) if item.lei == "LEI007" else item for item in BANKS]
    after = out_of_fold(changed, CHANNELS, scheme)
    assert after["LEI007"] == pytest.approx(before["LEI007"])


def test_a_country_is_predicted_without_any_of_its_banks() -> None:
    before = out_of_fold(BANKS, CHANNELS, Scheme.ONE_COUNTRY)
    changed = [
        replace(item, eba_depletion=40.0) if item.country == "IT" else item for item in BANKS
    ]
    after = out_of_fold(changed, CHANNELS, Scheme.ONE_COUNTRY)
    for item in BANKS:
        if item.country == "IT":
            assert after[item.lei] == pytest.approx(before[item.lei])


def test_the_half_scheme_predicts_only_the_validation_half() -> None:
    predictions = out_of_fold(BANKS, CHANNELS, Scheme.HALF)
    assert len(predictions) == len(BANKS) // 2
    assert all(int(lei[3:]) % 2 == 1 for lei in predictions)


def test_the_published_validation_on_the_56_eba_banks() -> None:
    # Les chiffres de docs/evaluations/stress-testing-validation-eba.md, au centième près
    recalibration = supervisory_recalibration()
    schemes = {item.scheme: item for item in recalibration.schemes}
    main = schemes[Scheme.FIVE_FOLDS]
    assert main.before.count == 56
    assert main.before.rank_correlation == pytest.approx(-0.06, abs=0.005)
    assert main.before.mean_gap == pytest.approx(2.61, abs=0.005)
    assert main.after.rank_correlation == pytest.approx(0.69, abs=0.005)
    assert main.after.mean_gap == pytest.approx(0.95, abs=0.005)
    # Le gain tient quand un pays entier est mis de côté
    assert schemes[Scheme.ONE_COUNTRY].after.rank_correlation == pytest.approx(0.70, abs=0.005)
    ablations = {item.kind: item for item in recalibration.ablations}
    assert ablations[AblationKind.WITHOUT_EARNINGS].after.rank_correlation < 0.2
    assert ablations[AblationKind.EARNINGS_AND_CHAIN].after.rank_correlation > 0.7
