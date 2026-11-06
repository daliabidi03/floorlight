"""Schémas de l'administration des instruments et des sources (ADM-02, ADR-007 D20)."""

from datetime import date, datetime
from decimal import Decimal

from pydantic import ConfigDict, Field

from app.domain.instrument import AssetClass
from app.domain.sector_taxonomy import Sector
from app.schemas.catalogue import (
    CamelModel,
    InstrumentHistoryResponse,
    OfficialLinkResponse,
    to_history_response,
    to_official_link,
)
from app.services.catalogue_service import InstrumentOrigin
from app.services.data_refresh_service import DataFeed, DataRefresh
from app.services.data_source_admin_service import AdminDataSource, SourceChanges, SourceState
from app.services.instrument_admin_service import (
    AdminInstrument,
    AdminInstrumentPage,
    InstrumentChanges,
    InstrumentChoices,
)

MAX_NAME_LENGTH = 80
MAX_DESCRIPTION_LENGTH = 500
MAX_TEXT_LENGTH = 80
COUNTRY_PATTERN = r"^[A-Z]{2}$"


class InstrumentTermsBody(CamelModel):
    """Caractéristiques de la classe d'actifs ; celles des autres classes restent vides."""

    sector: Sector | None = Field(default=None, description="Action : un des 11 secteurs communs")
    unit: str | None = Field(default=None, description="Matière première, ex. baril")
    base_currency: str | None = None
    quote_currency: str | None = None
    issuer: str | None = Field(default=None, description="Obligation")
    issuer_country: str | None = Field(default=None, examples=["DE"])
    coupon_rate: Decimal | None = Field(
        default=None, description="Décimale par an : 0.025 pour 2,5 %", examples=["0.025"]
    )
    maturity_date: date | None = None
    coupon_frequency: int | None = Field(default=None, description="Coupons par an : 1, 2 ou 4")
    credit_spread_bps: int | None = Field(default=None, description="Écart de crédit (pb)")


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
    reference_price: Decimal = Field(description="Prix de départ du mode Simulé, valeur simulée")
    is_active: bool = Field(description="Faux : archivé, ni coté ni affiché")
    version: int = Field(description="À renvoyer avec une modification (contrôle des conflits)")
    updated_at: datetime


class AdminInstrumentDetailResponse(AdminInstrumentResponse):
    """Un instrument ouvert dans l'administration : ses liens officiels et son historique."""

    official_links: list[OfficialLinkResponse] = Field(
        description="Au moins un lien : émetteur, contrat, banques centrales, place de cotation"
    )
    link_note: str | None = Field(description="Pourquoi le site de l'émetteur manque ; vide sinon")
    history: InstrumentHistoryResponse | None = Field(description="Vide sans historique")


class MarketChoiceResponse(CamelModel):
    code: str
    name: str


class AssetClassMarketsResponse(CamelModel):
    asset_class: AssetClass
    markets: list[MarketChoiceResponse]


class InstrumentChoicesResponse(CamelModel):
    markets: list[AssetClassMarketsResponse] = Field(description="Places de chaque classe")


class AdminInstrumentPageResponse(CamelModel):
    items: list[AdminInstrumentResponse] = Field(description="Archivés compris si demandés")
    page: int = Field(description="Numéro de la page, à partir de 0")
    size: int
    total_count: int = Field(description="Instruments qui passent les filtres, toutes pages")


class InstrumentUpdate(CamelModel):
    """Textes descriptifs. Tout autre champ est refusé (422) : les caractéristiques financières et
    le symbole chez le fournisseur viennent de l'import du catalogue (ADR-035)."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=MAX_NAME_LENGTH)
    description: str = Field(min_length=1, max_length=MAX_DESCRIPTION_LENGTH)
    sector: Sector | None = Field(default=None, description="Action : un des 11 secteurs communs")
    unit: str | None = Field(default=None, max_length=MAX_TEXT_LENGTH)
    issuer: str | None = Field(default=None, max_length=MAX_TEXT_LENGTH)
    issuer_country: str | None = Field(default=None, pattern=COUNTRY_PATTERN)
    version: int = Field(ge=1, description="Version lue : 409 si l'instrument a changé depuis")

    def changes(self) -> InstrumentChanges:
        return InstrumentChanges(
            name=self.name.strip(),
            description=self.description.strip(),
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
    cadence: str = Field(description="Fréquence de mise à jour, en mots")
    state: SourceState = Field(
        description="UP_TO_DATE, LATE (en retard), NEVER (jamais relevée), IMPORT (import ponctuel)"
        ", INTERNAL (calcul de Floorlight)"
    )
    version: int
    updated_at: datetime


class DataRefreshResponse(CamelModel):
    feed: DataFeed = Field(description="NEWS (actualités), OFFICIAL_DATA (données officielles)")
    requested_at: datetime | None = Field(description="Dernière demande ; vide sans demande")
    handled_at: datetime | None = Field(description="Prise en charge ; vide si elle est en attente")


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


def to_admin_instrument_detail(
    item: AdminInstrument, origin: InstrumentOrigin
) -> AdminInstrumentDetailResponse:
    return AdminInstrumentDetailResponse(
        **to_admin_instrument_response(item).model_dump(),
        official_links=[to_official_link(checked) for checked in origin.links],
        link_note=origin.link_note,
        history=None if origin.history is None else to_history_response(origin.history),
    )


def to_instrument_choices_response(choices: InstrumentChoices) -> InstrumentChoicesResponse:
    return InstrumentChoicesResponse(
        markets=[
            AssetClassMarketsResponse(
                asset_class=asset_class,
                markets=[MarketChoiceResponse(code=item.code, name=item.name) for item in markets],
            )
            for asset_class, markets in choices.markets.items()
        ],
    )


def to_admin_instrument_page(page: AdminInstrumentPage) -> AdminInstrumentPageResponse:
    return AdminInstrumentPageResponse(
        items=[to_admin_instrument_response(item) for item in page.items],
        page=page.page,
        size=page.size,
        total_count=page.total_count,
    )


def to_data_refresh_response(refresh: DataRefresh) -> DataRefreshResponse:
    return DataRefreshResponse(
        feed=refresh.feed, requested_at=refresh.requested_at, handled_at=refresh.handled_at
    )


def to_data_source_response(source: AdminDataSource) -> AdminDataSourceResponse:
    return AdminDataSourceResponse(
        code=source.code,
        name=source.name,
        kind=source.kind,
        url=source.url,
        licence=source.licence,
        retrieved_at=source.retrieved_at,
        cadence=source.cadence,
        state=source.state,
        version=source.version,
        updated_at=source.updated_at,
    )
