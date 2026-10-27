"""Prix d'une obligation à taux fixe à partir d'une courbe de taux zéro-coupon (docs/formules.md).

Conventions (simplifiées, écrites ici et dans la fiche de formule) :
- temps en années : nombre de jours / 365 (« ACT/365 fixe ») ;
- actualisation continue : un flux F payé dans t années vaut F · e^(-(r(t) + s)·t) aujourd'hui,
  avec r(t) le taux zéro de la courbe et s l'écart de crédit de l'émetteur ;
- coupon couru : coupon de la période, fois les jours écoulés sur les jours de la période
  (« ACT/ACT ») ;
- prix affiché : prix pied de coupon (« clean ») = prix plein (« dirty ») - coupon couru,
  pour un nominal de 100.
"""

import calendar
import math
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date

DAYS_PER_YEAR = 365
MONTHS_PER_YEAR = 12
BASIS_POINT = 0.0001


@dataclass(frozen=True, slots=True)
class FixedRateBond:
    """Obligation à taux fixe : coupon annuel (0.0425 = 4,25 %), échéance, coupons par an."""

    coupon_rate: float
    maturity: date
    coupon_frequency: int
    face_value: float = 100.0

    def __post_init__(self) -> None:
        if self.coupon_frequency not in (1, 2, 4, 12):
            raise ValueError("fréquence de coupon attendue : 1, 2, 4 ou 12 par an")

    @property
    def coupon_amount(self) -> float:
        return self.face_value * self.coupon_rate / self.coupon_frequency

    @property
    def months_between_coupons(self) -> int:
        return MONTHS_PER_YEAR // self.coupon_frequency


def add_months(day: date, months: int) -> date:
    """Même jour `months` mois plus tard (ou plus tôt), ramené au dernier jour du mois au besoin."""
    month_index = day.month - 1 + months
    year = day.year + month_index // MONTHS_PER_YEAR
    month = month_index % MONTHS_PER_YEAR + 1
    last_day = calendar.monthrange(year, month)[1]
    return date(year, month, min(day.day, last_day))


def coupon_dates_after(bond: FixedRateBond, settlement: date) -> list[date]:
    """Dates des coupons encore à payer (après `settlement`), l'échéance comprise, triées."""
    if settlement >= bond.maturity:
        return []
    dates = []
    step = 0
    while (payment := add_months(bond.maturity, -step * bond.months_between_coupons)) > settlement:
        dates.append(payment)
        step += 1
    return sorted(dates)


def previous_coupon_date(bond: FixedRateBond, settlement: date) -> date:
    """Dernier coupon payé (ou date de départ de la période en cours)."""
    next_coupon = coupon_dates_after(bond, settlement)[0]
    return add_months(next_coupon, -bond.months_between_coupons)


def year_fraction(start: date, end: date) -> float:
    """Durée en années, convention ACT/365 fixe."""
    return (end - start).days / DAYS_PER_YEAR


def accrued_interest(bond: FixedRateBond, settlement: date) -> float:
    """Coupon couru : la part du coupon en cours déjà « gagnée » par le vendeur (ACT/ACT)."""
    if settlement >= bond.maturity:
        return 0.0
    next_coupon = coupon_dates_after(bond, settlement)[0]
    period_start = add_months(next_coupon, -bond.months_between_coupons)
    elapsed = (settlement - period_start).days
    period = (next_coupon - period_start).days
    return bond.coupon_amount * elapsed / period


def dirty_price(
    bond: FixedRateBond,
    settlement: date,
    zero_rate: Callable[[float], float],
    credit_spread_bps: float = 0.0,
) -> float:
    """Somme des flux restants actualisés : Σ F_i · e^(-(r(t_i) + s)·t_i)."""
    spread = credit_spread_bps * BASIS_POINT
    total = 0.0
    for payment_date in coupon_dates_after(bond, settlement):
        time = year_fraction(settlement, payment_date)
        cash_flow = bond.coupon_amount + (bond.face_value if payment_date == bond.maturity else 0.0)
        total += cash_flow * math.exp(-(zero_rate(time) + spread) * time)
    return total


def clean_price(
    bond: FixedRateBond,
    settlement: date,
    zero_rate: Callable[[float], float],
    credit_spread_bps: float = 0.0,
) -> float:
    """Prix coté (pied de coupon), pour un nominal de 100."""
    return dirty_price(bond, settlement, zero_rate, credit_spread_bps) - accrued_interest(
        bond, settlement
    )
