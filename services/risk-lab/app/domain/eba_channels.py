"""Les canaux de perte d'une banque européenne, tirés de ses expositions publiées (F-ST-32).

Chaque canal croise une exposition de fin 2024 (exercice de transparence 2025 de l'EBA) avec le
choc du scénario adverse de l'ESRB qui la touche. Il se lit en points de CET1 quand le lien est
mécanique (titres souverains, résultat avant provisions), en intensité sinon (une part des actifs
pondérés multipliée par un choc) : le recalage (`app.ml.eba_recalibration`) en fait des points.
Rien ne vient des résultats du stress test : ce serait lire la réponse avant de la prédire.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from enum import StrEnum

from app.domain.stress_scenarios import ShockVariable

PERCENT = 100.0
# Le stress test européen dure trois ans (2025 à 2027)
HORIZON_YEARS = 3
SOVEREIGN_PREFIX = "SOVEREIGN_DURATION_"


class Channel(StrEnum):
    """Les canaux, dans l'ordre de l'écran."""

    CHAIN = "CHAIN"
    CORPORATE = "CORPORATE"
    MORTGAGE = "MORTGAGE"
    RETAIL = "RETAIL"
    SOVEREIGN = "SOVEREIGN"
    MARKET = "MARKET"
    OPERATIONAL = "OPERATIONAL"
    EARNINGS = "EARNINGS"
    INTERNAL_MODELS = "INTERNAL_MODELS"


CHANNEL_LABELS = {
    Channel.CHAIN: "Baisse vue par notre chaîne",
    Channel.CORPORATE: "Crédit aux entreprises \u00d7 recul cumulé du PIB",
    Channel.MORTGAGE: "Crédit immobilier résidentiel \u00d7 baisse des prix du logement",
    Channel.RETAIL: "Autre crédit aux ménages \u00d7 hausse du chômage",
    Channel.SOVEREIGN: (
        "Titres souverains à la juste valeur \u00d7 durée \u00d7 hausse des taux longs"
    ),
    Channel.MARKET: "Actifs pondérés du risque de marché \u00d7 baisse des actions",
    Channel.OPERATIONAL: "Part du risque opérationnel dans les actifs pondérés",
    Channel.EARNINGS: "Résultat avant provisions sur trois ans, en déduction",
    Channel.INTERNAL_MODELS: "Part des expositions en modèles internes",
}


@dataclass(frozen=True)
class BankChannels:
    """Une banque du stress test européen : ses canaux et la baisse publiée par l'EBA."""

    lei: str
    name: str
    country: str
    eba_depletion: float
    values: Mapping[Channel, float]


def _worst(path: tuple[float, ...]) -> float:
    return min(path)


def _rate_rise(path: Mapping[ShockVariable, tuple[float, ...]]) -> float:
    """La plus forte hausse des taux longs sur trois ans, en points ; jamais une baisse."""
    return max(max(path.get(ShockVariable.POLICY_RATE, (0.0,))), 0.0)


def sovereign_points(
    exposures: Mapping[str, float],
    home: Mapping[ShockVariable, tuple[float, ...]],
    paths: Mapping[str, Mapping[ShockVariable, tuple[float, ...]]],
    risk_weighted: float,
) -> float:
    """La perte de valeur des titres souverains à la juste valeur, en points de CET1.

    Pour chaque pays émetteur : le montant, fois sa durée approchée, fois la hausse de ses taux
    longs, rapporté aux actifs pondérés. Un émetteur sans trajectoire de taux dans le scénario
    prend celle du pays de la banque. Aucune couverture n'est comptée : c'est un plafond, que le
    recalage réduit.
    """
    loss = 0.0
    for code, duration_amount in exposures.items():
        if not code.startswith(SOVEREIGN_PREFIX):
            continue
        issuer = paths.get(code.removeprefix(SOVEREIGN_PREFIX))
        has_path = issuer is not None and ShockVariable.POLICY_RATE in issuer
        rise = _rate_rise(issuer if issuer is not None and has_path else home)
        loss += duration_amount * rise / PERCENT
    return loss / risk_weighted * PERCENT


def pre_provision_profit(items: Mapping[str, float]) -> float:
    """Ce que la banque gagne avant le coût du risque en 2024, en millions d'euros."""
    return (
        items["INTEREST_INCOME"]
        - items["INTEREST_EXPENSE"]
        + items["NET_FEES"]
        + items["OTHER_INCOME"]
        - items["ADMINISTRATIVE_EXPENSES"]
        - items["DEPRECIATION"]
    )


def exposure_channels(
    items: Mapping[str, float],
    exposures: Mapping[str, float],
    home: Mapping[ShockVariable, tuple[float, ...]],
    paths: Mapping[str, Mapping[ShockVariable, tuple[float, ...]]],
    chain_depletion: float,
) -> dict[Channel, float]:
    """F-ST-32 : les canaux d'une banque, sous le scénario adverse de son pays."""
    risk_weighted = items["RISK_EXPOSURE"]

    def share(code: str) -> float:
        return exposures.get(code, 0.0) / risk_weighted

    standardised = exposures.get("EXPOSURE_SA", 0.0)
    internal = exposures.get("EXPOSURE_IRB", 0.0)
    total = standardised + internal
    return {
        Channel.CHAIN: chain_depletion,
        Channel.CORPORATE: share("CORPORATE") * -sum(home[ShockVariable.GDP_GROWTH]),
        Channel.MORTGAGE: share("MORTGAGE") * -_worst(home[ShockVariable.COLLATERAL_VALUE]),
        Channel.RETAIL: share("RETAIL") * max(home[ShockVariable.UNEMPLOYMENT]),
        Channel.SOVEREIGN: sovereign_points(exposures, home, paths, risk_weighted),
        Channel.MARKET: share("MARKET_RWA") * -_worst(home[ShockVariable.EQUITY_MARKET]),
        Channel.OPERATIONAL: share("OPERATIONAL_RWA") * PERCENT,
        # Négatif : le résultat avant provisions absorbe des pertes pendant trois ans
        Channel.EARNINGS: -pre_provision_profit(items) * HORIZON_YEARS / risk_weighted * PERCENT,
        Channel.INTERNAL_MODELS: internal / total * PERCENT if total else 0.0,
    }
