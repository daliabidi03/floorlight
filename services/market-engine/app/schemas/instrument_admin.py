"""Schémas de l'administration des instruments et des sources (ADM-02, ADR-007 D20)."""

from datetime import date, datetime
from decimal import Decimal

from pydantic import Field

from app.domain.instrument import SYMBOL_PATTERN, AssetClass
from app.domain.instrument_definition import InstrumentTerms, NewInstrument
from app.domain.sector_taxonomy import Sector
from app.schemas.catalogue import CamelModel
from app.services.data_source_admin_service import AdminDataSource, SourceChanges
from app.services.instrument_admin_service import (
    AdminInstrument,
    AdminInstrumentPage,
    InstrumentChanges,
    InstrumentChoices,
)

MAX_NAME_LENGTH = 80
MAX_DESCRIPTION_LENGTH = 500
MAX_TEXT_LENGTH = 80
# Symbole chez le fournisseur d'historique et de cotations (ex. TTE.PA, EURUSD=X, CL=F)
HISTORY_SYMBOL_PATTERN = r"^[A-Z0-9.=^-]{1,20}$"
CURRENCY_PATTERN = r"^[A-Z]{3}$"
COUNTRY_PATTERN = r"^[A-Z]{2}$"


class InstrumentTermsBody(CamelModel):
    """Caractéristiques de la classe d'actifs ; celles des autres classes restent vides."""

    sector: Sector | None = Field(default=None, description="Action : un des 11 secteurs communs")
    unit: str | None = Field(
        default=None, max_length=MAX_TEXT_LENGTH, description="Matière première, ex. baril"
    )
    base_currency: str | None = Field(default=None, pattern=CURRENCY_PATTERN)
    quote_currency: str | None = Field(default=None, pattern=CURRENCY_PATTERN)
    issuer: str | None = Field(default=None, max_length=MAX_TEXT_LENGTH, description="Obligation")
    issuer_country: str | None = Field(default=None, pattern=COUNTRY_PATTERN, examples=["DE"])
    coupon_rate: Decimal | None = Field(
        default=None, description="Décimale par an : 0.025 pour 2,5 %", examples=["0.025"]
    )
    maturity_date: date | None = None
    coupon_frequency: int | None = Field(default=None, description="Coupons par an : 1, 2 ou 4")
    credit_spread_bps: int | None = Field(default=None, description="Écart de crédit (pb)")

    def terms(self) -> InstrumentTerms:
        return InstrumentTerms(
            sector=self.sector,
            unit=self.unit,
            base_currency=self.base_currency,
            quote_currency=self.quote_currency,
            issuer=self.issuer,
            issuer_country=self.issuer_country,
            coupon_rate=self.coupon_rate,
            maturity_date=self.maturity_date,
            coupon_frequency=self.coupon_frequency,
            credit_spread_bps=self.credit_spread_bps,
        )


class AdminInstrumentResponse(CamelModel):
    symbol: str
    name: str
    asset_class: AssetClass
    market_code: str
    currency: str
    tick_size: Decimal
    lot_size: Decimal
    description: str
    history_symbol: str | None = Field(description="Symbole chez le fournisseur (Yahoo)")
    terms: InstrumentTermsBody
    reference_price: Decimal = Field(description="Prix de départ du mode Simulé")
    is_active: bool = Field(description="Faux : archivé, ni coté ni affiché")
    version: int = Field(description="À renvoyer avec une modification (contrôle des conflits)")
    updated_at: datetime


class MarketChoiceResponse(CamelModel):
    code: str
    name: str
    currency: str | None = Field(description="Devise de la place ; nulle pour le Forex")


class AssetClassMarketsResponse(CamelModel):
    asset_class: AssetClass
    markets: list[MarketChoiceResponse]


class InstrumentChoicesResponse(CamelModel):
    markets: list[AssetClassMarketsResponse] = Field(description="Places de chaque classe")
    pair_currencies: list[str] = Field(description="Devises des paires que l'on peut créer")


class AdminInstrumentPageResponse(CamelModel):
    items: list[AdminInstrumentResponse] = Field(description="Archivés compris si demandés")
    page: int = Field(description="Numéro de la page, à partir de 0")
    size: int
    total_count: int = Field(description="Instruments qui passent les filtres, toutes pages")


class InstrumentCreate(CamelModel):
    symbol: str = Field(pattern=SYMBOL_PATTERN.pattern, examples=["NESN"])
    name: str = Field(min_length=1, max_length=MAX_NAME_LENGTH)
    asset_class: AssetClass
    market_code: str = Field(min_length=1, max_length=40)
    tick_size: Decimal = Field(gt=0, examples=["0.01"])
    lot_size: Decimal = Field(gt=0, examples=["1"])
    description: str = Field(min_length=1, max_length=MAX_DESCRIPTION_LENGTH)
    history_symbol: str | None = Field(default=None, pattern=HISTORY_SYMBOL_PATTERN)
    reference_price: Decimal | None = Field(
        default=None, gt=0, description="Prix de départ ; calculé sur la courbe pour une obligation"
    )
    terms: InstrumentTermsBody = Field(default_factory=InstrumentTermsBody)

    def new_instrument(self) -> NewInstrument:
        return NewInstrument(
            symbol=self.symbol,
            name=self.name.strip(),
            asset_class=self.asset_class,
            market_code=self.market_code,
            tick_size=self.tick_size,
            lot_size=self.lot_size,
            description=self.description.strip(),
            history_symbol=self.history_symbol,
            terms=self.terms.terms(),
        )


class InstrumentUpdate(CamelModel):
    """Informations descriptives : les caractéristiques financières ne changent pas."""

    name: str = Field(min_length=1, max_length=MAX_NAME_LENGTH)
    description: str = Field(min_length=1, max_length=MAX_DESCRIPTION_LENGTH)
    history_symbol: str | None = Field(default=None, pattern=HISTORY_SYMBOL_PATTERN)
    sector: Sector | None = Field(default=None, description="Action : un des 11 secteurs communs")
    unit: str | None = Field(default=None, max_length=MAX_TEXT_LENGTH)
    issuer: str | None = Field(default=None, max_length=MAX_TEXT_LENGTH)
    issuer_country: str | None = Field(default=None, pattern=COUNTRY_PATTERN)
    version: int = Field(ge=1, description="Version lue : 409 si l'instrument a changé depuis")

    def changes(self) -> InstrumentChanges:
        return InstrumentChanges(
            name=self.name.strip(),
            description=self.description.strip(),
            history_symbol=self.history_symbol,
            sector=self.sector,
            descriptive={
                "unit": self.unit,
                "issuer": self.issuer,
                "issuerCountry": self.issuer_country,
            },
        )


class StatusUpdate(CamelModel):
    is_active: bool = Field(description="Faux pour archiver, vrai pour réactiver")
    version: int = Field(ge=1)


class AdminDataSourceResponse(CamelModel):
    code: str
    name: str
    kind: str = Field(description="MODEL, DATASET, PROVIDER, RSS, MACRO, EDITORIAL")
    url: str | None
    licence: str
    retrieved_at: datetime | None = Field(description="Dernière récupération (import, collecte)")
    version: int
    updated_at: datetime


class DataSourceUpdate(CamelModel):
    name: str = Field(min_length=1, max_length=200)
    url: str | None = Field(default=None, max_length=500)
    licence: str = Field(min_length=1, max_length=500)
    version: int = Field(ge=1)

    def changes(self) -> SourceChanges:
        url = (self.url or "").strip() or None
        return SourceChanges(name=self.name.strip(), url=url, licence=self.licence.strip())


def to_admin_instrument_response(item: AdminInstrument) -> AdminInstrumentResponse:
    attributes = item.attributes

    def text_of(name: str) -> str | None:
        value = attributes.get(name)
        return None if value is None else str(value)

    coupon = attributes.get("couponRate")
    maturity = attributes.get("maturityDate")
    frequency = attributes.get("couponFrequency")
    spread = attributes.get("creditSpreadBps")
    return AdminInstrumentResponse(
        symbol=item.symbol,
        name=item.name,
        asset_class=item.asset_class,
        market_code=item.market_code,
        currency=item.currency,
        tick_size=item.tick_size,
        lot_size=item.lot_size,
        description=item.description,
        history_symbol=item.history_symbol,
        terms=InstrumentTermsBody(
            sector=item.sector,
            unit=text_of("unit"),
            base_currency=text_of("baseCurrency"),
            quote_currency=text_of("quoteCurrency"),
            issuer=text_of("issuer"),
            issuer_country=text_of("issuerCountry"),
            coupon_rate=None if coupon is None else Decimal(str(coupon)),
            maturity_date=None if maturity is None else date.fromisoformat(str(maturity)),
            coupon_frequency=None if frequency is None else int(str(frequency)),
            credit_spread_bps=None if spread is None else int(str(spread)),
        ),
        reference_price=item.reference_price,
        is_active=item.is_active,
        version=item.version,
        updated_at=item.updated_at,
    )


def to_instrument_choices_response(choices: InstrumentChoices) -> InstrumentChoicesResponse:
    return InstrumentChoicesResponse(
        markets=[
            AssetClassMarketsResponse(
                asset_class=asset_class,
                markets=[
                    MarketChoiceResponse(code=item.code, name=item.name, currency=item.currency)
                    for item in markets
                ],
            )
            for asset_class, markets in choices.markets.items()
        ],
        pair_currencies=list(choices.pair_currencies),
    )


def to_admin_instrument_page(page: AdminInstrumentPage) -> AdminInstrumentPageResponse:
    return AdminInstrumentPageResponse(
        items=[to_admin_instrument_response(item) for item in page.items],
        page=page.page,
        size=page.size,
        total_count=page.total_count,
    )


def to_data_source_response(source: AdminDataSource) -> AdminDataSourceResponse:
    return AdminDataSourceResponse(
        code=source.code,
        name=source.name,
        kind=source.kind,
        url=source.url,
        licence=source.licence,
        retrieved_at=source.retrieved_at,
        version=source.version,
        updated_at=source.updated_at,
    )
