"""Paramètres des modèles de prix réglables par l'administrateur (ADM-06, ADR-007 D18).

Chaque modèle a ses paramètres (F-MKT-01 à 08) ; le modèle d'un instrument ne change pas, seuls
ses paramètres. Taux et volatilités en décimales et par an (0.19 = 19 %/an), comme partout dans
le code (docs/formules.md) ; l'interface les affiche en pourcentage.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from enum import StrEnum


class SimulationModel(StrEnum):
    """Modèle de prix d'un instrument (`simulation_parameters.model`)."""

    GBM = "GBM"
    MERTON = "MERTON"
    MEAN_REVERTING = "MEAN_REVERTING"
    YIELD_CURVE = "YIELD_CURVE"


class ParameterName(StrEnum):
    """Nom d'un paramètre, tel qu'enregistré en base (`simulation_parameters.parameters`)."""

    DRIFT = "drift"
    VOLATILITY = "volatility"
    JUMP_INTENSITY = "jumpIntensity"
    JUMP_MEAN = "jumpMean"
    JUMP_VOLATILITY = "jumpVolatility"
    MEAN_REVERSION = "meanReversion"
    LONG_TERM_PRICE = "longTermPrice"
    LEVEL_VOLATILITY = "levelVolatility"
    SLOPE_VOLATILITY = "slopeVolatility"
    CURVATURE_VOLATILITY = "curvatureVolatility"


@dataclass(frozen=True, slots=True)
class ParameterLimits:
    """Valeurs permises, bornes comprises : assez larges pour un krach, jamais absurdes."""

    minimum: float
    maximum: float

    def contains(self, value: float) -> bool:
        return self.minimum <= value <= self.maximum


PARAMETER_LIMITS: Mapping[ParameterName, ParameterLimits] = {
    # Dérive annuelle (mu) : de -50 % à +50 % par an
    ParameterName.DRIFT: ParameterLimits(-0.5, 0.5),
    # Volatilité annuelle (sigma) : de 1 % (presque immobile) à 200 % (crise extrême)
    ParameterName.VOLATILITY: ParameterLimits(0.01, 2.0),
    # Sauts de Merton : lambda sauts par an, taille moyenne et dispersion (en logarithme du prix)
    ParameterName.JUMP_INTENSITY: ParameterLimits(0.0, 50.0),
    ParameterName.JUMP_MEAN: ParameterLimits(-0.5, 0.5),
    ParameterName.JUMP_VOLATILITY: ParameterLimits(0.0, 1.0),
    # Vitesse de retour kappa (par an) : 1 = l'écart à l'équilibre se résorbe en un an environ
    ParameterName.MEAN_REVERSION: ParameterLimits(0.01, 50.0),
    # Prix d'équilibre des matières premières, dans la devise de cotation
    ParameterName.LONG_TERM_PRICE: ParameterLimits(0.0001, 1_000_000.0),
    # Volatilités des facteurs de la courbe des taux, en taux par an (0.008 = 0,8 point)
    ParameterName.LEVEL_VOLATILITY: ParameterLimits(0.0, 0.05),
    ParameterName.SLOPE_VOLATILITY: ParameterLimits(0.0, 0.05),
    ParameterName.CURVATURE_VOLATILITY: ParameterLimits(0.0, 0.05),
}

# Ce que l'administrateur règle pour chaque modèle (les obligations suivent leur courbe).
INSTRUMENT_PARAMETERS: Mapping[SimulationModel, tuple[ParameterName, ...]] = {
    SimulationModel.GBM: (ParameterName.DRIFT, ParameterName.VOLATILITY),
    SimulationModel.MERTON: (
        ParameterName.DRIFT,
        ParameterName.VOLATILITY,
        ParameterName.JUMP_INTENSITY,
        ParameterName.JUMP_MEAN,
        ParameterName.JUMP_VOLATILITY,
    ),
    SimulationModel.MEAN_REVERTING: (
        ParameterName.MEAN_REVERSION,
        ParameterName.LONG_TERM_PRICE,
        ParameterName.VOLATILITY,
    ),
    SimulationModel.YIELD_CURVE: (),
}

# Dynamique de Vasicek des trois facteurs de Nelson-Siegel, par devise (F-MKT-05)
CURVE_PARAMETERS: tuple[ParameterName, ...] = (
    ParameterName.MEAN_REVERSION,
    ParameterName.LEVEL_VOLATILITY,
    ParameterName.SLOPE_VOLATILITY,
    ParameterName.CURVATURE_VOLATILITY,
)


@dataclass(frozen=True, slots=True)
class ParameterProblem:
    code: str
    detail: str


def check_parameters(
    expected: tuple[ParameterName, ...], values: Mapping[ParameterName, float]
) -> ParameterProblem | None:
    """Le premier problème des valeurs proposées, ou None : chaque paramètre du modèle, et lui
    seul, dans ses bornes."""
    if not expected:
        return ParameterProblem(
            "NO_ADJUSTABLE_PARAMETER",
            "Le prix d'une obligation suit la courbe des taux de sa devise : réglez la courbe.",
        )
    if set(values) != set(expected):
        names = ", ".join(name.value for name in expected)
        return ParameterProblem(
            "PARAMETERS_DO_NOT_FIT_MODEL", f"Ce modèle se règle avec exactement : {names}."
        )
    for name in expected:
        limits = PARAMETER_LIMITS[name]
        if not limits.contains(values[name]):
            return ParameterProblem(
                "PARAMETER_OUT_OF_RANGE",
                f"{name.value} doit être compris entre {limits.minimum:g} et {limits.maximum:g}.",
            )
    return None
