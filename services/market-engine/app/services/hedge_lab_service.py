"""Laboratoire de la couverture (FOR-04 ; ADR-024 D3).

Sur la dernière année de séances communes aux deux instruments : le ratio de couverture de variance
minimale est estimé sur la première moitié, la couverture est posée le jour du milieu, puis
vérifiée sur la seconde moitié. Les deux instruments sont cotés dans la même devise : aucune
conversion ne vient brouiller la leçon. Calcul pur et rapide, sans rien enregistrer.
"""

from dataclasses import dataclass
from datetime import date
from decimal import ROUND_HALF_EVEN, Decimal

import numpy as np

from app.domain.hedging import (
    MIN_RETURNS_PER_HALF,
    HedgeEstimate,
    HedgeVerification,
    estimate_hedge,
    hedge_units,
    split_sessions,
    verify_hedge,
)
from app.domain.instrument import AssetClass, Instrument
from app.domain.portfolio_history import align
from app.domain.risk_metrics import simple_returns
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSource
from app.services.errors import InstrumentNotFoundError, RuleViolationError
from app.services.risk_history import RiskHistoryLoader

# Une année de rendements : la moitié pour estimer, la moitié pour vérifier
HEDGE_WINDOW_RETURNS = 252
SYNTHETIC_SOURCE = "SYNTHETIC"
MIN_EXPOSURE_VALUE = Decimal(100)
MAX_EXPOSURE_VALUE = Decimal(100_000_000)
CENT = Decimal("0.01")


@dataclass(frozen=True, slots=True)
class HedgeLabRequest:
    exposure_symbol: str
    hedge_symbol: str
    # Valeur de la position à couvrir, dans la devise des deux instruments
    exposure_value: Decimal


@dataclass(frozen=True, slots=True)
class HedgeCurvePoint:
    day: date
    unhedged: float
    hedged: float


@dataclass(frozen=True, slots=True)
class HedgeLabResult:
    exposure: Instrument
    hedge: Instrument
    exposure_value: Decimal
    estimation_first_day: date
    # Jour du milieu : fin de l'estimation, jour où la couverture est posée
    hedge_day: date
    verification_last_day: date
    returns_per_half: int
    estimate: HedgeEstimate
    # Unités de l'instrument de couverture à vendre (négatif : à acheter)
    units: int
    hedge_price: Decimal
    hedge_notional: Decimal
    verification: HedgeVerification
    unhedged_pnl: Decimal
    hedged_pnl: Decimal
    curve: tuple[HedgeCurvePoint, ...]
    sources: tuple[DataSource, ...]
    is_synthetic: bool


def _money(value: float) -> Decimal:
    return Decimal(str(value)).quantize(CENT, rounding=ROUND_HALF_EVEN)


class HedgeLabService:
    def __init__(self, catalogue: CatalogueRepository, histories: RiskHistoryLoader) -> None:
        self.catalogue = catalogue
        self.histories = histories

    def evaluate(self, request: HedgeLabRequest) -> HedgeLabResult:
        exposure = self._tradable(request.exposure_symbol)
        hedge = self._tradable(request.hedge_symbol)
        if exposure.symbol == hedge.symbol:
            raise RuleViolationError(
                "SAME_INSTRUMENT",
                "Choisissez un autre instrument pour couvrir : vendre la position elle-même, "
                "c'est la fermer.",
            )
        if exposure.currency != hedge.currency:
            raise RuleViolationError(
                "CURRENCY_MISMATCH",
                f"Les deux instruments doivent être cotés dans la même devise ({exposure.currency} "
                f"et {hedge.currency} ici) : choisissez une couverture en {exposure.currency}.",
            )
        history = align(
            [self.histories.closes_of(exposure.symbol), self.histories.closes_of(hedge.symbol)],
            HEDGE_WINDOW_RETURNS,
        )
        split = split_sessions(len(history.days))
        if split is None:
            raise RuleViolationError(
                "HISTORY_TOO_SHORT",
                f"Moins de {2 * MIN_RETURNS_PER_HALF} séances communes aux deux instruments : "
                "pas de quoi estimer puis vérifier une couverture.",
            )
        middle = split.middle
        exposure_prices = history.prices[:, 0]
        hedge_prices = history.prices[:, 1]
        estimate = estimate_hedge(
            simple_returns(exposure_prices[: middle + 1]),
            simple_returns(hedge_prices[: middle + 1]),
        )
        if estimate is None:
            raise RuleViolationError(
                "FLAT_HISTORY",
                "Un des deux cours n'a pas bougé pendant l'estimation : aucun ratio à calculer.",
            )
        value = float(request.exposure_value)
        hedge_price = float(hedge_prices[middle])
        units = hedge_units(estimate.ratio, value, hedge_price)
        verification = verify_hedge(exposure_prices[middle:], hedge_prices[middle:], value, units)
        sources = tuple(self.histories.sources([exposure.symbol, hedge.symbol]))
        return HedgeLabResult(
            exposure=exposure,
            hedge=hedge,
            exposure_value=request.exposure_value,
            estimation_first_day=history.days[0],
            hedge_day=history.days[middle],
            verification_last_day=history.days[-1],
            returns_per_half=middle,
            estimate=estimate,
            units=units,
            hedge_price=_money(hedge_price),
            hedge_notional=_money(units * hedge_price),
            verification=verification,
            unhedged_pnl=_money(float(verification.unhedged_values[-1]) - value),
            hedged_pnl=_money(float(verification.hedged_values[-1]) - value),
            curve=tuple(
                HedgeCurvePoint(day, float(unhedged), float(hedged))
                for day, unhedged, hedged in zip(
                    history.days[middle:],
                    np.asarray(verification.unhedged_values),
                    np.asarray(verification.hedged_values),
                    strict=True,
                )
            ),
            sources=sources,
            is_synthetic=any(source.code == SYNTHETIC_SOURCE for source in sources),
        )

    def _tradable(self, symbol: str) -> Instrument:
        instrument = self.catalogue.find_instrument(symbol)
        if instrument is None:
            raise InstrumentNotFoundError(symbol)
        if instrument.asset_class is AssetClass.INDEX:
            raise RuleViolationError(
                "UNTRADABLE_INSTRUMENT",
                f"{instrument.name} est un indice : il se suit, il ne s'achète ni ne se vend.",
            )
        return instrument
