"""Courbe de taux officielle d'un jour, et prix d'une obligation calculé sur elle (étape 3).

Une courbe est publiée par une source officielle (Trésor américain, BCE, Bundesbank) en taux par
maturité ; Floorlight en garde les facteurs de Nelson-Siegel ajustés (F-MKT-06), les mêmes que pour
l'historique des obligations : le prix du jour prolonge la courbe d'historique sans saut.
"""

from dataclasses import dataclass
from datetime import date, datetime

from app.domain.bond_pricing import FixedRateBond, clean_price
from app.domain.price_models import nelson_siegel_yield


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
