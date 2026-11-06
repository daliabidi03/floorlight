"""Courbe de taux officielle d'un jour, et prix d'une obligation calculé sur elle (étape 3).

Une courbe est publiée par une source officielle (Trésor américain, BCE, Bundesbank) en taux par
maturité ; Floorlight en garde les facteurs de Nelson-Siegel ajustés (F-MKT-06), les mêmes que pour
l'historique des obligations : le prix du jour prolonge la courbe d'historique sans saut.
"""

from dataclasses import dataclass
from datetime import date, datetime

from app.domain.bond_pricing import FixedRateBond, clean_price
from app.domain.price_models import nelson_siegel_yield

# Comment la courbe de chaque source devient un prix : dit à l'écran (règle d'or 19)
CURVE_METHODS = {
    "US_TREASURY": (
        "taux au pair du Trésor, lus comme des taux zéro, lissés par un ajustement de Nelson-Siegel"
    ),
    "ECB_YIELD_CURVE": "taux zéro de la BCE, lissés par un ajustement de Nelson-Siegel",
    "BUNDESBANK_YIELD_CURVE": (
        "taux zéro de la Bundesbank, lissés par un ajustement de Nelson-Siegel"
    ),
}


def spread_source_text(country_rate: float, germany_rate: float, month: str) -> str:
    """D'où vient l'écart de crédit d'un émetteur, en français : `month` au format « 2026-09 »."""
    year, month_number = month.split("-")
    country = str(country_rate).replace(".", ",")
    germany = str(germany_rate).replace(".", ",")
    return (
        f"taux à 10 ans de {country} % moins celui de l'Allemagne, {germany} %, "
        f"BCE, statistiques de convergence, {month_number}/{year}"
    )


@dataclass(frozen=True, slots=True)
class OfficialCurve:
    """Courbe d'une source (`curve` = code de la source) pour la journée `day`."""

    curve: str
    day: date
    level: float
    slope: float
    curvature: float
    decay_time: float
    retrieved_at: datetime

    def zero_rate(self, maturity: float) -> float:
        return nelson_siegel_yield(
            maturity, self.level, self.slope, self.curvature, self.decay_time
        )


def bond_clean_price(curve: OfficialCurve, bond: FixedRateBond, credit_spread_bps: float) -> float:
    """Prix pied de coupon (nominal 100) de l'obligation à la date de la courbe : ses flux
    actualisés aux taux zéro de la courbe, plus l'écart de crédit de l'émetteur (F-MKT-07)."""
    return clean_price(bond, curve.day, curve.zero_rate, credit_spread_bps)
