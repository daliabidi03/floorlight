"""Le recalage de notre chaîne sur les expositions publiées, validé hors échantillon (F-ST-32).

La baisse de CET1 publiée par l'EBA est expliquée par une combinaison linéaire des canaux de la
banque (`app.domain.eba_channels`). Les poids sont tous positifs ou nuls : une exposition ne peut
pas protéger d'un choc, et le résultat avant provisions entre déjà en négatif. La liste des
canaux et les signes ont été fixés avant tout calcul ; aucun canal n'est choisi d'après le
résultat.

Une banque n'est jamais jugée par un modèle qui l'a vue : chaque prédiction affichée vient d'un
modèle ajusté sans elle (cinq blocs). Trois autres découpages vérifient que le gain tient : une
banque à la fois, un pays à la fois, et une moitié pour calibrer, l'autre pour valider.
"""

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from enum import StrEnum
from statistics import median

import numpy as np
import numpy.typing as npt
from sklearn.linear_model import LinearRegression

from app.domain.eba_banks import CLOSE_GAP_POINTS, ranking_clause, spearman
from app.domain.eba_channels import BankChannels, Channel

FloatArray = npt.NDArray[np.float64]
FOLDS = 5
HALVES = 2
WIDE_GAP_POINTS = 2.0
ALL_CHANNELS = tuple(Channel)


class Scheme(StrEnum):
    FIVE_FOLDS = "FIVE_FOLDS"
    ONE_BANK = "ONE_BANK"
    ONE_COUNTRY = "ONE_COUNTRY"
    HALF = "HALF"


SCHEME_LABELS = {
    Scheme.FIVE_FOLDS: "Cinq blocs : chaque banque prédite par un modèle ajusté sans son bloc",
    Scheme.ONE_BANK: "Une banque à la fois : ajusté sur les 55 autres",
    Scheme.ONE_COUNTRY: "Un pays à la fois : ajusté sans aucune banque de ce pays",
    Scheme.HALF: "Une moitié pour calibrer, l'autre pour valider",
}


@dataclass(frozen=True)
class Fit:
    intercept: float
    weights: dict[Channel, float]


@dataclass(frozen=True)
class Metrics:
    """Notre baisse face à celle de l'EBA, sur un ensemble de banques."""

    count: int
    rank_correlation: float
    mean_gap: float
    close_count: int
    within_two: int
    median_depletion: float


@dataclass(frozen=True)
class SchemeResult:
    scheme: Scheme
    before: Metrics
    after: Metrics


class AblationKind(StrEnum):
    CHAIN_ONLY = "CHAIN_ONLY"
    WITHOUT_EARNINGS = "WITHOUT_EARNINGS"
    EARNINGS_AND_CHAIN = "EARNINGS_AND_CHAIN"


@dataclass(frozen=True)
class Ablation:
    """Le même recalage, sur une partie des canaux : d'où vient le gain."""

    kind: AblationKind
    label: str
    channels: tuple[Channel, ...]
    after: Metrics


@dataclass(frozen=True)
class Recalibration:
    fit: Fit
    schemes: list[SchemeResult]
    ablations: list[Ablation]
    # Par banque (LEI) : la baisse prédite sans la banque (cinq blocs)
    out_of_fold: dict[str, float]


def _matrix(banks: Sequence[BankChannels], channels: Sequence[Channel]) -> FloatArray:
    return np.array([[bank.values[channel] for channel in channels] for bank in banks])


def fit_weights(banks: Sequence[BankChannels], channels: Sequence[Channel]) -> Fit:
    """Moindres carrés à poids positifs ou nuls, constante libre."""
    model = LinearRegression(positive=True)
    model.fit(_matrix(banks, channels), np.array([bank.eba_depletion for bank in banks]))
    weights = {channel: float(value) for channel, value in zip(channels, model.coef_, strict=True)}
    return Fit(float(model.intercept_), weights)


def predict(fit: Fit, bank: BankChannels) -> float:
    return fit.intercept + sum(weight * bank.values[code] for code, weight in fit.weights.items())


def metrics(predicted: Sequence[float], published: Sequence[float]) -> Metrics:
    gaps = [ours - eba for ours, eba in zip(predicted, published, strict=True)]
    return Metrics(
        count=len(gaps),
        rank_correlation=spearman(list(published), list(predicted)),
        mean_gap=sum(abs(gap) for gap in gaps) / len(gaps) if gaps else 0.0,
        close_count=sum(abs(gap) <= CLOSE_GAP_POINTS for gap in gaps),
        within_two=sum(abs(gap) <= WIDE_GAP_POINTS for gap in gaps),
        median_depletion=median(predicted) if predicted else 0.0,
    )


def _groups(banks: Sequence[BankChannels], scheme: Scheme) -> list[str]:
    """Le groupe de chaque banque, dans l'ordre des LEI : déterministe, sans tirage."""
    if scheme is Scheme.FIVE_FOLDS:
        return [str(index % FOLDS) for index in range(len(banks))]
    if scheme is Scheme.ONE_BANK:
        return [bank.lei for bank in banks]
    if scheme is Scheme.ONE_COUNTRY:
        return [bank.country for bank in banks]
    return [str(index % HALVES) for index in range(len(banks))]


def out_of_fold(
    banks: Sequence[BankChannels], channels: Sequence[Channel], scheme: Scheme
) -> dict[str, float]:
    """Chaque banque prédite par un modèle ajusté sans son groupe.

    Pour la moitié, seul le second groupe est prédit, par un modèle ajusté sur le premier.
    """
    groups = _groups(banks, scheme)
    held_out = ["1"] if scheme is Scheme.HALF else sorted(set(groups))
    predictions: dict[str, float] = {}
    for group in held_out:
        training = [bank for bank, name in zip(banks, groups, strict=True) if name != group]
        fit = fit_weights(training, channels)
        for bank, name in zip(banks, groups, strict=True):
            if name == group:
                predictions[bank.lei] = predict(fit, bank)
    return predictions


def _compare(
    banks: Sequence[BankChannels], predictions: dict[str, float], value: Callable[[str], float]
) -> Metrics:
    judged = [bank for bank in banks if bank.lei in predictions]
    return metrics([value(bank.lei) for bank in judged], [bank.eba_depletion for bank in judged])


ABLATIONS = (
    (AblationKind.CHAIN_ONLY, "Notre chaîne seule, recalée", (Channel.CHAIN,)),
    (
        AblationKind.WITHOUT_EARNINGS,
        "Les expositions, sans le résultat avant provisions",
        tuple(channel for channel in ALL_CHANNELS if channel is not Channel.EARNINGS),
    ),
    (
        AblationKind.EARNINGS_AND_CHAIN,
        "Le résultat avant provisions et notre chaîne",
        (Channel.CHAIN, Channel.EARNINGS),
    ),
)


def recalibrate(banks: Sequence[BankChannels]) -> Recalibration:
    """F-ST-32 : le recalage, ses quatre validations hors échantillon et ses ablations."""
    ordered = sorted(banks, key=lambda bank: bank.lei)
    chain = {bank.lei: bank.values[Channel.CHAIN] for bank in ordered}
    schemes = []
    for scheme in Scheme:
        predictions = out_of_fold(ordered, ALL_CHANNELS, scheme)
        schemes.append(
            SchemeResult(
                scheme,
                before=_compare(ordered, predictions, chain.__getitem__),
                after=_compare(ordered, predictions, predictions.__getitem__),
            )
        )
    ablations = []
    for kind, label, channels in ABLATIONS:
        predictions = out_of_fold(ordered, channels, Scheme.FIVE_FOLDS)
        ablations.append(
            Ablation(kind, label, channels, _compare(ordered, predictions, predictions.__getitem__))
        )
    return Recalibration(
        fit=fit_weights(ordered, ALL_CHANNELS),
        schemes=schemes,
        ablations=ablations,
        out_of_fold=out_of_fold(ordered, ALL_CHANNELS, Scheme.FIVE_FOLDS),
    )


def _number(value: float, digits: int = 1) -> str:
    return f"{value:.{digits}f}".replace(".", ",").replace("-", "\u2212")


def recalibration_answer(recalibration: Recalibration) -> str:
    """La phrase de validation du recalage : avant, après, et d'où vient le gain."""
    main = next(item for item in recalibration.schemes if item.scheme is Scheme.FIVE_FOLDS)
    without_earnings = next(
        item for item in recalibration.ablations if item.kind is AblationKind.WITHOUT_EARNINGS
    )
    return (
        "Recalée sur les expositions publiées et jugée sur des banques qu'elle n'a pas vues "
        f"(cinq blocs), notre estimation s'écarte de l'EBA de {_number(main.after.mean_gap)} "
        f"point en moyenne, contre {_number(main.before.mean_gap)} avant, et "
        f"{ranking_clause(main.after.rank_correlation)}, contre "
        f"{_number(main.before.rank_correlation, 2)} avant. Le gain vient surtout du résultat "
        "avant provisions : sans lui, les expositions seules donnent une corrélation de "
        f"{_number(without_earnings.after.rank_correlation, 2)}."
    )
