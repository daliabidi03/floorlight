"""Laboratoire des stratégies d'options (FOR-04 ; ADR-024 D2).

Le modèle de Black-Scholes reçoit les données du moment, chacune citée : le dernier cours de
l'action, sa volatilité historique sur la dernière année de séances et le taux directeur de la
banque centrale de sa devise. L'utilisateur peut remplacer la volatilité et le taux pour en voir
l'effet. Calcul pur et rapide (quelques millisecondes), sans rien enregistrer.
"""

from dataclasses import dataclass
from datetime import UTC, date, datetime, time
from decimal import ROUND_HALF_EVEN, Decimal
from enum import StrEnum

from app.domain.instrument import AssetClass, Instrument
from app.domain.macro import ZONE_CURRENCY, MacroIndicatorKind, Zone
from app.domain.options.black_scholes import DAYS_PER_YEAR, Greeks, MarketInputs
from app.domain.options.market_inputs import continuous_rate, historical_volatility
from app.domain.options.strategies import (
    SHAPE_OF,
    SHAPES,
    StrategyKind,
    StrategyShape,
    breakevens,
    build_legs,
    curve_prices,
    extremes,
    pnl_at_expiry,
    pnl_today,
    position_greeks,
    price_legs,
    setup_cost,
)
from app.domain.portfolio_history import Closes
from app.domain.quote import DataSource as QuoteSource
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSource, DataSourceRepository
from app.services.errors import InstrumentNotFoundError, RuleViolationError
from app.services.fundamentals_service import LatestQuotes
from app.services.macro_repository import MacroRepository
from app.services.risk_history import RiskHistoryLoader

# Une année de séances pour la volatilité historique
VOLATILITY_SESSIONS = 252
SYNTHETIC_SOURCE = "SYNTHETIC"
# Bornes de la demande, vérifiées par le schéma et rappelées par l'interface
MIN_DAYS = 1
MAX_DAYS = 730
MIN_QUANTITY = 1
MAX_QUANTITY = 100_000
MIN_VOLATILITY = 0.01
MAX_VOLATILITY = 2.0
MIN_RATE = -0.05
MAX_RATE = 0.30
CENT = Decimal("0.01")
PREMIUM_QUANTUM = Decimal("0.0001")
RATE_ZONE_OF_CURRENCY: dict[str, Zone] = {
    currency: zone for zone, currency in ZONE_CURRENCY.items()
}


class SpotOrigin(StrEnum):
    LIVE_QUOTE = "LIVE_QUOTE"  # dernière cotation du fil des prix
    LAST_CLOSE = "LAST_CLOSE"  # aucune cotation publiée : dernière clôture de l'historique


@dataclass(frozen=True, slots=True)
class OptionLabRequest:
    symbol: str
    strategy: StrategyKind
    # Prix d'exercice en part du cours (1.05 = 105 %), du plus bas au plus haut
    moneyness: tuple[float, ...]
    days: int
    quantity: int
    # Remplacent la volatilité historique et le taux directeur quand ils sont donnés
    volatility: float | None = None
    annual_rate: float | None = None


@dataclass(frozen=True, slots=True)
class SpotUsed:
    value: Decimal
    origin: SpotOrigin
    quote_source: QuoteSource | None
    at: datetime


@dataclass(frozen=True, slots=True)
class VolatilityUsed:
    value: float
    is_entered: bool
    # Volatilité historique, même quand elle est remplacée ; None : historique trop court
    historical: float | None
    returns_count: int
    first_day: date | None
    last_day: date | None
    sources: tuple[DataSource, ...]
    is_synthetic: bool


@dataclass(frozen=True, slots=True)
class RateUsed:
    annual: float
    continuous: float
    is_entered: bool
    # Taux directeur publié, même quand il est remplacé ; None : aucun publié
    published: float | None
    zone: Zone | None
    period: str | None
    sources: tuple[DataSource, ...]


@dataclass(frozen=True, slots=True)
class LegLine:
    """Une jambe au prix du jour, pour une action : prime (ou cours), et ses sensibilités dans la
    position (une vente les inverse)."""

    kind: str
    side: str
    strike: Decimal | None
    price: Decimal
    greeks: Greeks


@dataclass(frozen=True, slots=True)
class CurvePoint:
    """Gain ou perte de toute la position, si le sous-jacent cotait `price`."""

    price: float
    at_expiry: float
    today: float


@dataclass(frozen=True, slots=True)
class OptionLabResult:
    instrument: Instrument
    strategy: StrategyShape
    days: int
    quantity: int
    spot: SpotUsed
    volatility: VolatilityUsed
    rate: RateUsed
    legs: tuple[LegLine, ...]
    # Pour toute la position : positif, on paie (débit) ; négatif, on encaisse (crédit)
    setup_cost: Decimal
    greeks: Greeks
    # Actions à acheter (positif) ou à vendre (négatif) pour un delta nul
    delta_hedge_shares: int
    breakevens: tuple[Decimal, ...]
    # None : sans limite
    max_gain: Decimal | None
    max_loss: Decimal | None
    curve: tuple[CurvePoint, ...]


def _quantize(value: float, quantum: Decimal) -> Decimal:
    return Decimal(str(value)).quantize(quantum, rounding=ROUND_HALF_EVEN)


def _on_tick(value: float, tick: Decimal) -> Decimal:
    """Prix d'exercice arrondi au pas de cotation de l'action."""
    ticks = (Decimal(str(value)) / tick).quantize(Decimal(1), rounding=ROUND_HALF_EVEN)
    return ticks * tick


class OptionLabService:
    def __init__(
        self,
        catalogue: CatalogueRepository,
        histories: RiskHistoryLoader,
        quotes: LatestQuotes,
        macro: MacroRepository,
        data_sources: DataSourceRepository,
    ) -> None:
        self.catalogue = catalogue
        self.histories = histories
        self.quotes = quotes
        self.macro = macro
        self.data_sources = data_sources

    def strategies(self) -> tuple[StrategyShape, ...]:
        return SHAPES

    def market_of(
        self, symbol: str, volatility: float | None, annual_rate: float | None
    ) -> tuple[Instrument, SpotUsed, VolatilityUsed, RateUsed]:
        """Le cours, la volatilité et le taux d'une action, avec leur origine : ceux que le
        laboratoire utilise, repris par les produits structurés (EXT-145)."""
        instrument = self._equity(symbol)
        closes = self.histories.closes_of(instrument.symbol)
        return (
            instrument,
            self._spot(instrument, closes),
            self._volatility(instrument.symbol, closes, volatility),
            self._rate(instrument.currency, annual_rate),
        )

    def evaluate(self, request: OptionLabRequest) -> OptionLabResult:
        instrument = self._equity(request.symbol)
        closes = self.histories.closes_of(instrument.symbol)
        spot = self._spot(instrument, closes)
        volatility = self._volatility(instrument.symbol, closes, request.volatility)
        rate = self._rate(instrument.currency, request.annual_rate)
        spot_value = float(spot.value)
        market = MarketInputs(
            spot=spot_value,
            years=request.days / DAYS_PER_YEAR,
            rate=rate.continuous,
            volatility=volatility.value,
        )
        strikes = [
            _on_tick(spot_value * moneyness, instrument.tick_size)
            for moneyness in request.moneyness
        ]
        try:
            legs = build_legs(request.strategy, [float(strike) for strike in strikes])
        except ValueError as error:
            raise RuleViolationError("INVALID_STRIKES", f"{error}.") from error
        priced = price_legs(legs, market)
        cost = setup_cost(priced)
        quantity = request.quantity
        limits = extremes(legs, cost)
        greeks = position_greeks(priced).scaled(quantity)
        return OptionLabResult(
            instrument=instrument,
            strategy=SHAPE_OF[request.strategy],
            days=request.days,
            quantity=quantity,
            spot=spot,
            volatility=volatility,
            rate=rate,
            legs=tuple(
                LegLine(
                    kind=item.leg.kind.value,
                    side=item.leg.side.value,
                    strike=None
                    if item.leg.strike is None
                    else _on_tick(item.leg.strike, instrument.tick_size),
                    price=_quantize(item.price, PREMIUM_QUANTUM),
                    greeks=item.greeks.scaled(item.leg.side.sign),
                )
                for item in priced
            ),
            setup_cost=_quantize(cost * quantity, CENT),
            greeks=greeks,
            delta_hedge_shares=-round(greeks.delta),
            breakevens=tuple(_quantize(price, CENT) for price in breakevens(legs, cost)),
            max_gain=None
            if limits.max_gain is None
            else _quantize(limits.max_gain * quantity, CENT),
            max_loss=None
            if limits.max_loss is None
            else _quantize(limits.max_loss * quantity, CENT),
            curve=tuple(
                CurvePoint(
                    price=price,
                    at_expiry=pnl_at_expiry(legs, cost, price) * quantity,
                    today=pnl_today(
                        legs,
                        cost,
                        MarketInputs(price, market.years, market.rate, market.volatility),
                    )
                    * quantity,
                )
                for price in curve_prices(spot_value, legs, market)
            ),
        )

    def _equity(self, symbol: str) -> Instrument:
        instrument = self.catalogue.find_instrument(symbol)
        if instrument is None:
            raise InstrumentNotFoundError(symbol)
        if instrument.asset_class is not AssetClass.EQUITY:
            raise RuleViolationError(
                "UNSUPPORTED_UNDERLYING",
                "Le laboratoire valorise des options sur actions : choisissez une action. Les "
                "options sur devises ou sur matières premières suivent d'autres modèles.",
            )
        return instrument

    def _spot(self, instrument: Instrument, closes: Closes) -> SpotUsed:
        quote = self.quotes.latest(instrument.symbol)
        if quote is not None:
            return SpotUsed(quote.price, SpotOrigin.LIVE_QUOTE, quote.source, quote.market_time)
        if not closes:
            raise RuleViolationError(
                "NO_PRICE", f"Aucun cours connu pour {instrument.symbol} : réessayez plus tard."
            )
        last_day = max(closes)
        return SpotUsed(
            _on_tick(closes[last_day], instrument.tick_size),
            SpotOrigin.LAST_CLOSE,
            None,
            datetime.combine(last_day, time(), tzinfo=UTC),
        )

    def _volatility(self, symbol: str, closes: Closes, entered: float | None) -> VolatilityUsed:
        days = sorted(closes)[-(VOLATILITY_SESSIONS + 1) :]
        historical = historical_volatility([closes[day] for day in days])
        value = entered if entered is not None else historical
        if value is None:
            raise RuleViolationError(
                "NO_VOLATILITY",
                "Moins de trois mois d'historique pour estimer la volatilité : saisissez-en une.",
            )
        sources = tuple(self.histories.sources([symbol]))
        return VolatilityUsed(
            value=value,
            is_entered=entered is not None,
            historical=historical,
            returns_count=max(len(days) - 1, 0),
            first_day=days[0] if days else None,
            last_day=days[-1] if days else None,
            sources=sources,
            is_synthetic=any(source.code == SYNTHETIC_SOURCE for source in sources),
        )

    def _rate(self, currency: str, entered: float | None) -> RateUsed:
        zone = RATE_ZONE_OF_CURRENCY.get(currency)
        latest = (
            None if zone is None else self.macro.latest_of(zone, MacroIndicatorKind.POLICY_RATE)
        )
        if latest is None:
            if entered is None:
                raise RuleViolationError(
                    "NO_RATE",
                    f"Aucun taux directeur publié pour la devise {currency} : saisissez un taux.",
                )
            return RateUsed(entered, continuous_rate(entered), True, None, None, None, ())
        annual = latest.value if entered is None else entered
        return RateUsed(
            annual=annual,
            continuous=continuous_rate(annual),
            is_entered=entered is not None,
            published=latest.value,
            zone=latest.zone,
            period=latest.period,
            sources=tuple(self.data_sources.find_all([latest.source])),
        )
