"""Schémas des démonstrations publiques de la page d'accueil (ADR-015)."""

from datetime import datetime
from decimal import Decimal

from pydantic import Field

from app.schemas.catalogue import CamelModel
from app.services.data_source_repository import DataSource
from app.services.platform_pulse import PlatformPulse
from app.services.public_demo_service import DemoExecution, PricePath
from floorlight_execution_model import OrderSide

# Garde-fous : une démonstration ne demande pas de calcul démesuré
MAX_STEPS = 500
MAX_QUANTITY = Decimal(1_000_000)
MAX_PRICE = Decimal(1_000_000)
MAX_CASH = Decimal(1_000_000_000)


class PricePathResponse(CamelModel):
    model: str = Field(
        description="Modèle : GBM (mouvement brownien géométrique)", examples=["GBM"]
    )
    reference_symbol: str = Field(
        description="Instrument dont le modèle fournit la dérive et la volatilité (pas le cours)",
        examples=["KO"],
    )
    reference_name: str = Field(examples=["Coca-Cola"])
    drift: float = Field(description="Dérive annuelle (mu)", examples=[0.06])
    volatility: float = Field(description="Volatilité annuelle (sigma)", examples=[0.19])
    step_days: int = Field(description="Durée d'un pas, en journées de bourse", examples=[1])
    prices: list[float] = Field(description="Prix simulés, en base 100 : le premier vaut 100")


class DemoOrderRequest(CamelModel):
    quantity: Decimal = Field(gt=0, le=MAX_QUANTITY, examples=["100"])
    price: Decimal = Field(
        gt=0, le=MAX_PRICE, description="Dernier prix (milieu de fourchette)", examples=["100"]
    )
    cash: Decimal = Field(
        gt=0,
        le=MAX_CASH,
        description="Liquidités de départ, en USD : le capital de démonstration de core-api",
        examples=["100000"],
    )


class DemoPortfolioResponse(CamelModel):
    cash_before: Decimal
    cash_after: Decimal = Field(description="Liquidités moins le montant et les frais")
    quantity: Decimal
    cost_basis: Decimal = Field(description="Base de coût : montant et frais d'achat")
    position_value: Decimal = Field(description="Valeur de la position au dernier prix")
    unrealized_pnl: Decimal = Field(description="P&L latent : valeur moins base de coût")


class DemoExecutionResponse(CamelModel):
    side: OrderSide = Field(description="Toujours un achat : le portefeuille part sans position")
    status: str = Field(description="FILLED, PARTIALLY_FILLED", examples=["FILLED"])
    requested_quantity: Decimal
    filled_quantity: Decimal
    last_price: Decimal = Field(description="Dernier prix, milieu de la fourchette")
    bid: Decimal = Field(description="Prix acheteur (bid) : on vend à ce prix")
    ask: Decimal = Field(description="Prix vendeur (ask) : on achète à ce prix, avant l'impact")
    executed_price: Decimal
    market_value: Decimal = Field(
        description="Quantité exécutée fois dernier prix : la valeur avant tout coût"
    )
    notional: Decimal = Field(description="Quantité exécutée fois prix d'exécution")
    spread_cost: Decimal = Field(description="Coût de la demi-fourchette")
    impact_cost: Decimal = Field(description="Coût de l'impact de la taille de l'ordre (slippage)")
    commission: Decimal = Field(description="Frais de courtage")
    total_cost: Decimal = Field(description="Débité des liquidités : montant et frais")
    spread_bps: Decimal = Field(description="Fourchette complète, en points de base")
    commission_bps: Decimal = Field(description="Frais, en points de base du montant")
    parameters_version: int = Field(description="Version des paramètres d'exécution appliqués")
    model_version: str
    portfolio: DemoPortfolioResponse


class ServiceStateResponse(CamelModel):
    name: str = Field(examples=["core-api"])
    is_up: bool


class PlatformPulseResponse(CamelModel):
    quotes_per_second: float | None = Field(
        description="Cotations reçues par core-api, par seconde, sur la dernière minute"
    )
    quote_delivery_p95_ms: float | None = Field(
        description="Délai de livraison d'une cotation au navigateur, 95e centile sur 5 minutes"
    )
    api_p95_ms: float | None = Field(
        description="Temps de réponse de l'API au gateway, 95e centile sur 5 minutes"
    )
    services: list[ServiceStateResponse]
    measured_at: datetime
    source: str = Field(description="D'où viennent les mesures", examples=["Prometheus"])


def to_price_path_response(path: PricePath) -> PricePathResponse:
    return PricePathResponse(
        model="GBM",
        reference_symbol=path.reference_symbol,
        reference_name=path.reference_name,
        drift=path.drift,
        volatility=path.volatility,
        step_days=path.step_days,
        prices=path.prices,
    )


def to_execution_response(execution: DemoExecution) -> DemoExecutionResponse:
    fill = execution.outcome.fill
    if fill is None:
        raise ValueError("une démonstration au marché s'exécute toujours")
    portfolio = execution.portfolio
    return DemoExecutionResponse(
        side=OrderSide.BUY,
        status=execution.outcome.status.value,
        requested_quantity=execution.quantity,
        filled_quantity=fill.quantity,
        last_price=execution.price,
        bid=execution.bid,
        ask=execution.ask,
        executed_price=fill.price,
        market_value=fill.quantity * execution.price,
        notional=fill.notional,
        spread_cost=fill.spread_cost,
        impact_cost=fill.impact_cost,
        commission=fill.commission,
        total_cost=fill.notional + fill.commission,
        spread_bps=execution.spread_bps,
        commission_bps=execution.commission_bps,
        parameters_version=execution.parameters_version,
        model_version=execution.outcome.model_version,
        portfolio=DemoPortfolioResponse(
            cash_before=portfolio.cash_before,
            cash_after=portfolio.cash_after,
            quantity=portfolio.quantity,
            cost_basis=portfolio.cost_basis,
            position_value=portfolio.position_value,
            unrealized_pnl=portfolio.unrealized_pnl,
        ),
    )


def to_pulse_response(pulse: PlatformPulse) -> PlatformPulseResponse:
    return PlatformPulseResponse(
        quotes_per_second=pulse.quotes_per_second,
        quote_delivery_p95_ms=pulse.quote_delivery_p95_ms,
        api_p95_ms=pulse.api_p95_ms,
        services=[ServiceStateResponse(name=s.name, is_up=s.is_up) for s in pulse.services],
        measured_at=pulse.measured_at,
        source="Prometheus",
    )


class PublicSourceResponse(CamelModel):
    """Une source de Floorlight, telle que la page « Sources et méthodologie » la présente."""

    code: str = Field(examples=["ECB_YIELD_CURVE"])
    name: str
    kind: str = Field(
        description="Nature : PROVIDER (cours), DATASET (jeu de données), MACRO (statistique "
        "officielle), RSS (actualités), MODEL (calcul de Floorlight), EDITORIAL (texte)",
        examples=["DATASET"],
    )
    is_official: bool = Field(description="Institution publique (banque centrale, statistique)")
    provides: str = Field(description="Ce que la source fournit à Floorlight, en une phrase")
    cadence: str = Field(
        description="Quand elle publie, avec quel retard, quand Floorlight la relit"
    )
    url: str | None
    licence: str
    retrieved_at: datetime | None = Field(description="Dernière récupération, en UTC")


def to_public_source_response(source: DataSource) -> PublicSourceResponse:
    return PublicSourceResponse(
        code=source.code,
        name=source.name,
        kind=source.kind,
        is_official=source.is_official,
        provides=source.provides,
        cadence=source.cadence,
        url=source.url,
        licence=source.licence,
        retrieved_at=source.retrieved_at,
    )
