"""Démonstrations publiques de la page d'accueil (ADR-015 D2, D3) : les modèles de la plateforme,
sans aucun cours de fournisseur.

- Trajectoire : mouvement brownien géométrique (`price_models.gbm_step`) avec la dérive et la
  volatilité du modèle de Coca-Cola dans le moteur, en base 100 (le cours réel n'est pas montré :
  il vient d'un fournisseur dont les conditions interdisent la rediffusion, ADR-010). Un pas est une
  journée de bourse.
- Ordre : un achat au marché par le modèle d'exécution unique (`floorlight_execution_model`), avec
  les paramètres des actions réglés par l'administrateur et le volume moyen du même instrument. La
  démonstration ignore les horaires de séance : l'ordre s'exécute toujours. Le portefeuille de
  démonstration (capital donné par core-api) est ensuite tenu comme un vrai : flux de liquidités
  (F-TRD-09), base de coût, valeur au dernier prix et P&L latent (F-TRD-11), en dollars arrondis
  au centime à chaque étape (F-TRD-03).
"""

from dataclasses import dataclass
from decimal import ROUND_HALF_EVEN, Decimal

import numpy as np

from app.domain.instrument import AssetClass as CatalogueAssetClass
from app.domain.price_models import gbm_step
from app.domain.risk_metrics import TRADING_DAYS_PER_YEAR
from app.services.catalogue_repository import CatalogueRepository
from app.services.execution_parameters_service import ExecutionParametersService
from app.services.simulation_repository import SimulationRepository
from floorlight_execution_model import (
    AssetClass,
    ExecutionOutcome,
    MarketSnapshot,
    OrderSide,
    OrderToExecute,
    OrderType,
    simulate_execution,
)
from floorlight_execution_model.costs import bid_and_ask

# Instrument dont le modèle sert à la démonstration : ses paramètres, jamais son cours
DEMO_REFERENCE = "KO"
START_PRICE = 100.0
PRICE_DECIMALS = 4
DEMO_TICK_SIZE = Decimal("0.01")
DEMO_LOT_SIZE = Decimal(1)
# Le portefeuille de démonstration est en dollars : montants au centime (F-TRD-03)
CENT = Decimal("0.01")


@dataclass(frozen=True, slots=True)
class PricePath:
    reference_symbol: str
    reference_name: str
    drift: float
    volatility: float
    step_days: int
    prices: list[float]


@dataclass(frozen=True, slots=True)
class DemoPortfolio:
    """Le portefeuille de démonstration après l'achat : une seule position."""

    cash_before: Decimal
    cash_after: Decimal
    quantity: Decimal
    cost_basis: Decimal
    position_value: Decimal
    unrealized_pnl: Decimal


@dataclass(frozen=True, slots=True)
class DemoExecution:
    quantity: Decimal
    price: Decimal
    bid: Decimal
    ask: Decimal
    outcome: ExecutionOutcome
    spread_bps: Decimal
    commission_bps: Decimal
    parameters_version: int
    portfolio: DemoPortfolio


class PublicDemoService:
    def __init__(
        self,
        catalogue: CatalogueRepository,
        simulation: SimulationRepository,
        parameters: ExecutionParametersService,
    ) -> None:
        self.catalogue = catalogue
        self.simulation = simulation
        self.parameters = parameters

    def price_path(self, steps: int, seed: int, start: float = START_PRICE) -> PricePath:
        """`steps` journées de bourse simulées, toujours les mêmes pour une même graine."""
        drift, volatility = self._drift_and_volatility()
        shocks = np.random.default_rng(seed).standard_normal(steps)
        dt = 1 / TRADING_DAYS_PER_YEAR
        prices = [start]
        for shock in shocks:
            prices.append(gbm_step(prices[-1], drift, volatility, dt, float(shock)))
        instrument = self.catalogue.find_instrument(DEMO_REFERENCE)
        return PricePath(
            reference_symbol=DEMO_REFERENCE,
            reference_name=DEMO_REFERENCE if instrument is None else instrument.name,
            drift=drift,
            volatility=volatility,
            step_days=1,
            prices=[round(price, PRICE_DECIMALS) for price in prices],
        )

    def buy(self, quantity: Decimal, price: Decimal, cash: Decimal) -> DemoExecution:
        """Un achat au marché de l'action de démonstration au prix donné, payé sur `cash`."""
        view = self.parameters.of(AssetClass(CatalogueAssetClass.EQUITY.value))
        model = self.simulation.model_parameters().get(DEMO_REFERENCE)
        values = model.values if model is not None else {}
        volatility = Decimal(
            str(values.get("volatility", view.parameters.default_annual_volatility))
        )
        volume = Decimal(
            str(values.get("averageDailyVolume", view.parameters.default_daily_volume))
        )
        snapshot = MarketSnapshot(
            price=price,
            tick_size=DEMO_TICK_SIZE,
            lot_size=DEMO_LOT_SIZE,
            annual_volatility=volatility,
            average_daily_volume=volume,
            is_session_open=True,
        )
        order = OrderToExecute(side=OrderSide.BUY, order_type=OrderType.MARKET, quantity=quantity)
        outcome = simulate_execution(order, snapshot, view.parameters)
        bid, ask = bid_and_ask(price, view.parameters.spread_bps)
        return DemoExecution(
            quantity=quantity,
            price=price,
            bid=bid,
            ask=ask,
            outcome=outcome,
            spread_bps=view.parameters.spread_bps,
            commission_bps=view.parameters.commission_bps,
            parameters_version=view.version,
            portfolio=_portfolio_after(outcome, price, cash),
        )

    def _drift_and_volatility(self) -> tuple[float, float]:
        model = self.simulation.model_parameters().get(DEMO_REFERENCE)
        values = model.values if model is not None else {}
        return float(str(values.get("drift", 0.06))), float(str(values.get("volatility", 0.2)))


def _cents(amount: Decimal) -> Decimal:
    return amount.quantize(CENT, rounding=ROUND_HALF_EVEN)


def _portfolio_after(outcome: ExecutionOutcome, price: Decimal, cash: Decimal) -> DemoPortfolio:
    """Achat : flux F = -(montant + frais), base de coût C = -F (F-TRD-09) ; P&L latent
    U = q * P - C au dernier prix P (F-TRD-11)."""
    fill = outcome.fill
    if fill is None:
        raise ValueError("un achat au marché de démonstration s'exécute toujours")
    cost_basis = _cents(fill.notional + fill.commission)
    position_value = _cents(fill.quantity * price)
    return DemoPortfolio(
        cash_before=_cents(cash),
        cash_after=_cents(cash) - cost_basis,
        quantity=fill.quantity,
        cost_basis=cost_basis,
        position_value=position_value,
        unrealized_pnl=position_value - cost_basis,
    )
