"""Contrats du catalogue vu par un visiteur (ADR-029 D2, D3) : les champs du catalogue connecté,
plus la dernière cotation d'un instrument affichable ; jamais un cours de fournisseur tiers."""

from datetime import datetime
from decimal import Decimal

from pydantic import Field

from app.domain.quote import DataSource, Quote
from app.schemas.catalogue import (
    BondTerms,
    CamelModel,
    CatalogueFacetsResponse,
    CommodityTerms,
    CurrencyPairTerms,
    EquityProfile,
    InstrumentHistoryResponse,
    InstrumentPageResponse,
    InstrumentSummary,
    MarketResponse,
    OfficialLinkResponse,
    ReferencePriceResponse,
    to_instrument_detail,
    to_instrument_page,
)
from app.services.public_catalogue_service import PublicInstrument, PublicPage

RESERVED_REASON = (
    "Les conditions du fournisseur de ce cours ne permettent pas de l'afficher à un visiteur : "
    "connectez-vous pour le voir."
)


class PublicQuoteResponse(CamelModel):
    """Dernière cotation publiée d'un instrument affichable (simulé ou calculé sur une courbe)."""

    price: Decimal = Field(examples=["10.84"])
    previous_close: Decimal = Field(description="Clôture de la veille, base de la variation")
    quoted_at: datetime = Field(description="Instant du prix sur sa place, en UTC")
    source: DataSource = Field(description="SIMULATED, COMPUTED_FROM_CURVE…, badgé à l'écran")


class PublicInstrumentRow(CamelModel):
    instrument: InstrumentSummary
    quote: PublicQuoteResponse | None = Field(
        description="Absente pour un cours réservé, ou tant qu'aucune cotation n'est publiée"
    )
    is_quote_reserved: bool = Field(
        description="Cours d'un fournisseur tiers, réservé aux inscrits"
    )


class PublicInstrumentPageResponse(CamelModel):
    items: list[PublicInstrumentRow]
    page: int = Field(description="Numéro de la page, à partir de 0")
    size: int
    total_count: int = Field(description="Instruments qui passent les filtres, toutes pages")
    facets: CatalogueFacetsResponse
    reserved_reason: str = Field(description="Pourquoi un cours est réservé aux inscrits")


class PublicInstrumentDetail(InstrumentSummary):
    """La fiche connectée (`InstrumentDetail`), sans prix de départ quand il vient d'un
    fournisseur réservé, avec la dernière cotation d'un instrument affichable."""

    description: str
    market: MarketResponse
    reference_price: ReferencePriceResponse | None = Field(
        description="Prix de départ de la simulation ; absent si son fournisseur est réservé"
    )
    equity: EquityProfile | None
    bond: BondTerms | None
    currency_pair: CurrencyPairTerms | None
    commodity: CommodityTerms | None
    official_links: list[OfficialLinkResponse]
    link_note: str | None
    history: InstrumentHistoryResponse | None
    quote: PublicQuoteResponse | None
    is_quote_reserved: bool
    reserved_reason: str | None = Field(description="Pourquoi le cours est réservé ; vide sinon")


def to_public_quote(quote: Quote | None) -> PublicQuoteResponse | None:
    if quote is None:
        return None
    return PublicQuoteResponse(
        price=quote.price,
        previous_close=quote.session.previous_close,
        quoted_at=quote.market_time,
        source=quote.source,
    )


def to_public_page(public: PublicPage) -> PublicInstrumentPageResponse:
    page: InstrumentPageResponse = to_instrument_page(public.page, public.facets)
    return PublicInstrumentPageResponse(
        items=[
            PublicInstrumentRow(
                instrument=summary,
                quote=to_public_quote(public.quotes.get(summary.symbol)),
                is_quote_reserved=summary.symbol not in public.displayable,
            )
            for summary in page.items
        ],
        page=page.page,
        size=page.size,
        total_count=page.total_count,
        facets=page.facets,
        reserved_reason=RESERVED_REASON,
    )


def to_public_instrument(public: PublicInstrument) -> PublicInstrumentDetail:
    detail = to_instrument_detail(public.view).model_dump(by_alias=False)
    if not public.is_displayable:
        detail["reference_price"] = None
    return PublicInstrumentDetail(
        **detail,
        quote=to_public_quote(public.quote),
        is_quote_reserved=not public.is_displayable,
        reserved_reason=None if public.is_displayable else RESERVED_REASON,
    )
