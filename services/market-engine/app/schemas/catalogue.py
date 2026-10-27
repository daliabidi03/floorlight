"""Schémas des réponses du catalogue : places de cotation et instruments.

Montants et pas de cotation en `Decimal` : ils voyagent en JSON sous forme de texte ("0.01"),
jamais en nombre à virgule flottante (CLAUDE.md §9).
"""

from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from app.domain.instrument import AssetClass, Instrument
from app.domain.trading_session import SessionState
from app.services.catalogue_service import InstrumentView, MarketView


class CamelModel(BaseModel):
    """Noms en camelCase dans le JSON, comme le reste de l'API."""

    model_config = ConfigDict(
        alias_generator=to_camel, validate_by_name=True, serialize_by_alias=True
    )


class SessionWindowResponse(CamelModel):
    opens: str = Field(description="Ouverture, jour et heure locale", examples=["MON 09:30"])
    closes: str = Field(description="Clôture, jour et heure locale", examples=["MON 16:00"])
    pre_open_minutes: int = Field(
        description="Durée de la pré-ouverture, en minutes", examples=[180]
    )


class MarketResponse(CamelModel):
    code: str = Field(examples=["NYSE"])
    name: str = Field(examples=["New York Stock Exchange"])
    timezone: str = Field(
        description="Fuseau horaire IANA de la place", examples=["America/New_York"]
    )
    session_state: SessionState = Field(description="État du marché maintenant")
    next_change_at: datetime = Field(description="Prochain changement d'état (UTC)")
    next_session_state: SessionState = Field(description="État après ce changement")
    sessions: list[SessionWindowResponse] = Field(
        description="Séances de la semaine, en heure locale"
    )


class InstrumentSummary(CamelModel):
    symbol: str = Field(examples=["KO"])
    name: str = Field(examples=["Coca-Cola"])
    asset_class: AssetClass
    market_code: str = Field(examples=["NYSE"])
    currency: str = Field(description="Devise de cotation (ISO 4217)", examples=["USD"])
    tick_size: Decimal = Field(description="Plus petite variation de prix", examples=["0.01"])
    lot_size: Decimal = Field(description="Quantité minimale négociable", examples=["1"])


class EquityProfile(CamelModel):
    sector: str = Field(examples=["Consommation de base"])


class BondTerms(CamelModel):
    issuer: str = Field(examples=["Trésor des États-Unis"])
    coupon_rate: Decimal = Field(description="Coupon annuel (0.0425 = 4,25 %)", examples=["0.0425"])
    maturity_date: date
    coupon_frequency: int = Field(description="Coupons par an", examples=[2])
    face_value: Decimal = Field(description="Nominal de référence du prix", examples=["100"])
    credit_spread_bps: int = Field(
        description="Écart de taux sur la courbe de référence, en points de base"
    )
    is_representative_issue: bool = Field(description="Émission type, choisie pour l'apprentissage")


class CurrencyPairTerms(CamelModel):
    base_currency: str = Field(examples=["EUR"])
    quote_currency: str = Field(examples=["USD"])


class CommodityTerms(CamelModel):
    unit: str = Field(description="Unité de cotation", examples=["baril"])


class InstrumentDetail(InstrumentSummary):
    description: str = Field(description="Explication en une phrase, pour le Mode Découverte")
    market: MarketResponse
    equity: EquityProfile | None
    bond: BondTerms | None
    currency_pair: CurrencyPairTerms | None
    commodity: CommodityTerms | None


def to_market_response(view: MarketView) -> MarketResponse:
    return MarketResponse(
        code=view.market.code,
        name=view.market.name,
        timezone=view.market.schedule.timezone.key,
        session_state=view.status.state,
        next_change_at=view.status.next_change_at,
        next_session_state=view.status.next_state,
        sessions=[
            SessionWindowResponse(
                opens=str(window.opens),
                closes=str(window.closes),
                pre_open_minutes=window.pre_open_minutes,
            )
            for window in view.market.schedule.windows
        ],
    )


def to_instrument_summary(instrument: Instrument) -> InstrumentSummary:
    return InstrumentSummary(
        symbol=instrument.symbol,
        name=instrument.name,
        asset_class=instrument.asset_class,
        market_code=instrument.market_code,
        currency=instrument.currency,
        tick_size=instrument.tick_size,
        lot_size=instrument.lot_size,
    )


def to_instrument_detail(view: InstrumentView) -> InstrumentDetail:
    """Les caractéristiques propres à la classe d'actif viennent de la colonne JSON `attributes`."""
    instrument = view.instrument
    attributes = instrument.attributes
    asset_class = instrument.asset_class
    return InstrumentDetail(
        **to_instrument_summary(instrument).model_dump(),
        description=instrument.description,
        market=to_market_response(view.market),
        equity=EquityProfile.model_validate(attributes)
        if asset_class is AssetClass.EQUITY
        else None,
        bond=BondTerms.model_validate(attributes) if asset_class is AssetClass.BOND else None,
        currency_pair=(
            CurrencyPairTerms.model_validate(attributes)
            if asset_class is AssetClass.FOREX
            else None
        ),
        commodity=CommodityTerms.model_validate(attributes)
        if asset_class is AssetClass.COMMODITY
        else None,
    )
