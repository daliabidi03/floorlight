"""Le laboratoire de courbe d'une obligation (EXT-06, ADR-040 D10)."""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime

from app.domain.bond_pricing import FixedRateBond
from app.domain.curve_lab import (
    NelsonSiegelCurve,
    VasicekCurve,
    price_on_curve,
)
from app.domain.instrument import AssetClass, Instrument
from app.domain.official_curve import OfficialCurve
from app.domain.price_models import nelson_siegel_yield
from app.services.catalogue_repository import CatalogueRepository
from app.services.errors import InstrumentNotFoundError, RuleViolationError
from app.services.official_curve_repository import OfficialCurveRepository

DEFAULT_SPEED = 0.3
DEFAULT_VOLATILITY = 0.01
DEFAULT_DECAY_TIME = 2.0
OFFICIAL_CURVE_KEY = "officialCurve"
SPREAD_KEY = "creditSpreadBps"


@dataclass(frozen=True, slots=True)
class LabStart:
    """Les réglages de départ : la courbe du jour, ou le coupon faute de courbe officielle."""

    settlement: date
    credit_spread_bps: int
    curve_day: date | None
    curve_code: str | None
    nelson_siegel: NelsonSiegelCurve
    vasicek: VasicekCurve


class CurveLabService:
    def __init__(
        self,
        catalogue: CatalogueRepository,
        curves: OfficialCurveRepository,
        market_time: Callable[[], datetime],
    ) -> None:
        self.catalogue = catalogue
        self.curves = curves
        self.market_time = market_time

    def _bond(self, symbol: str) -> tuple[Instrument, FixedRateBond]:
        instrument = self.catalogue.find_instrument(symbol)
        if instrument is None:
            raise InstrumentNotFoundError(symbol)
        if instrument.asset_class is not AssetClass.BOND:
            raise RuleViolationError("NOT_A_BOND", "Le laboratoire porte sur une obligation.")
        return instrument, FixedRateBond.from_attributes(instrument.attributes)

    def start(self, symbol: str) -> LabStart:
        instrument, bond = self._bond(symbol)
        spread = int(str(instrument.attributes.get(SPREAD_KEY, 0)))
        code = instrument.attributes.get(OFFICIAL_CURVE_KEY)
        latest = [] if code is None else self.curves.latest(str(code), 1)
        settlement = self.market_time().date()
        if latest:
            return _from_official(latest[0], settlement, spread, str(code))
        return LabStart(
            settlement,
            spread,
            None,
            None,
            NelsonSiegelCurve(bond.coupon_rate, 0.0, 0.0, DEFAULT_DECAY_TIME),
            VasicekCurve(DEFAULT_SPEED, bond.coupon_rate, DEFAULT_VOLATILITY, bond.coupon_rate),
        )

    def price(
        self, symbol: str, zero_rate: Callable[[float], float], credit_spread_bps: float
    ) -> tuple[LabStart, tuple[float, ...], float, float]:
        _, bond = self._bond(symbol)
        settlement = self.market_time().date()
        if bond.maturity <= settlement:
            raise RuleViolationError("BOND_MATURED", "Cette obligation est déjà remboursée.")
        priced = price_on_curve(bond, settlement, zero_rate, credit_spread_bps)
        return self.start(symbol), priced.rates, priced.clean_price, priced.yield_to_maturity


def _from_official(curve: OfficialCurve, settlement: date, spread: int, code: str) -> LabStart:
    short_rate = nelson_siegel_yield(
        0.0, curve.level, curve.slope, curve.curvature, curve.decay_time
    )
    return LabStart(
        settlement,
        spread,
        curve.day,
        code,
        NelsonSiegelCurve(curve.level, curve.slope, curve.curvature, curve.decay_time),
        VasicekCurve(DEFAULT_SPEED, curve.level, DEFAULT_VOLATILITY, short_rate),
    )
