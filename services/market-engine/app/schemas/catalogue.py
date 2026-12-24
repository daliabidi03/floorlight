"""Schémas des réponses du catalogue : places de cotation et instruments.

Montants et pas de cotation en `Decimal` : ils voyagent en JSON sous forme de texte ("0.01"),
jamais en nombre à virgule flottante (CLAUDE.md §9).
"""

from collections.abc import Mapping
from datetime import UTC, date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter
from pydantic.alias_generators import to_camel

from app.domain.catalogue_filter import CatalogueFacets, FacetCount, InstrumentPage
from app.domain.instrument import AssetClass, Instrument
from app.domain.instrument_logo import LogoKind
from app.domain.price_provenance import simulated_reason
from app.domain.quote_route import QuoteProvider
from app.domain.sector_taxonomy import SECTOR_LABELS, Sector
from app.domain.session_summary import SessionSummary
from app.domain.trading_session import SessionState
from app.services.catalogue_service import (
    CheckedLink,
    HistoryOrigin,
    InstrumentView,
    MarketView,
)
from app.services.instrument_logo_repository import LogoCredit
from app.services.link_checker import LinkOutcome
from app.services.official_links import LinkKind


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


class CalendarDayResponse(CamelModel):
    day: date = Field(description="Jour, dans le fuseau de la place")
    is_closed: bool = Field(description="Vrai : jour férié ; faux : séance écourtée")
    closes_at: datetime | None = Field(
        description="Clôture anticipée (UTC), vide un jour férié", examples=[None]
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
    upcoming_calendar_days: list[CalendarDayResponse] = Field(
        description="Jours fériés et séances écourtées des 60 prochains jours"
    )
    calendar_source: str | None = Field(
        description="Source des jours fériés ; vide quand la place n'en publie pas",
        examples=["exchange_calendars 4.13.2 (licence Apache-2.0), calendrier XNYS"],
    )
    calendar_until: date | None = Field(description="Dernier jour couvert par ce calendrier")
    schedule_note: str | None = Field(
        description="Simplification des horaires simulés, à signaler",
        examples=["Horaires d'hiver (09:00-14:00)."],
    )
    city: str | None = Field(
        description="Ville de la place sur la carte ; vide pour un marché de gré à gré sans lieu "
        "unique",
        examples=["New York"],
    )
    latitude: float | None = Field(description="Latitude de la ville, degrés décimaux")
    longitude: float | None = Field(description="Longitude de la ville, degrés décimaux")
    reference_symbol: str | None = Field(
        description="Instrument dont la variation du jour représente la place (son indice s'il "
        "est au catalogue)",
        examples=["SPX"],
    )


class InstrumentSummary(CamelModel):
    symbol: str = Field(examples=["KO"])
    name: str = Field(examples=["Coca-Cola"])
    asset_class: AssetClass
    market_code: str = Field(examples=["NYSE"])
    currency: str = Field(description="Devise de cotation (ISO 4217)", examples=["USD"])
    tick_size: Decimal = Field(description="Plus petite variation de prix", examples=["0.01"])
    lot_size: Decimal = Field(description="Quantité minimale négociable", examples=["1"])
    is_tradable: bool = Field(description="Faux pour un indice : on le suit sans l'acheter")
    quote_provider: QuoteProvider | None = Field(
        description="Fournisseur de ses cotations réelles (mode Réel différé) ; vide : toujours "
        "simulé"
    )
    quote_delay_minutes: int | None = Field(
        description="Délai publié par ce fournisseur pour la place, en minutes (0 : temps réel) ; "
        "vide s'il ne le publie pas",
        examples=[15],
    )
    logo_url: str | None = Field(
        default=None,
        description="Adresse de sa petite image (logo, drapeau, matière première) ; vide : "
        "monogramme à l'écran (EXT-65)",
        examples=["/logos/KO"],
    )
    simulated_reason: str | None = Field(
        default=None,
        description="Sans fournisseur : pourquoi ses cours sont toujours simulés (EXT-58), lu dans "
        "la bulle ⓘ",
    )
    sector: Sector | None = Field(
        description="Secteur commun d'une action (11 secteurs GICS) ; vide pour les autres classes"
    )
    sector_label: str | None = Field(examples=["Consommation de base"])
    is_etf: bool = Field(
        default=False,
        description="Vrai : un ETF, fonds coté qui suit un indice ; il s'échange comme une action",
    )
    is_featured: bool = Field(
        description="Instrument du catalogue d'origine, montré dans le bandeau des cotations"
    )


class IndexListResponse(CamelModel):
    code: str = Field(examples=["SPX"])
    name: str = Field(examples=["S&P 500"])
    source_url: str = Field(description="Page qui publie la liste des constituants (Wikipédia)")


class EquityProfile(CamelModel):
    sector: Sector
    sector_label: str = Field(examples=["Consommation de base"])
    sector_source: str | None = Field(
        description="Classement d'où vient le secteur (GICS, ICB…) ou « classement Floorlight »",
        examples=["GICS : Consumer Staples"],
    )
    activity: str | None = Field(
        description="Activité détaillée, quand le catalogue la précise", examples=["Boissons"]
    )
    isin: str | None = Field(examples=["US1912161007"])
    lei: str | None = Field(description="Identifiant d'entité juridique (ISO 17442)")
    index_lists: list[IndexListResponse] = Field(
        description="Listes d'indices dont la société fait partie"
    )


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


class FundTerms(CamelModel):
    """Un ETF : ce qu'il suit et qui le gère (EXT-244)."""

    issuer: str = Field(examples=["iShares (BlackRock)"])
    tracked_index: str = Field(examples=["S&P 500"])


class ReferencePriceResponse(CamelModel):
    value: Decimal = Field(description="Prix de départ de la simulation", examples=["91.18"])
    as_of: date = Field(description="Date de ce prix")
    source: str = Field(examples=["Yahoo Finance, dernier cours du 27/10/2026"])


class OfficialLinkResponse(CamelModel):
    kind: LinkKind = Field(
        description="ISSUER (relations investisseurs, agence de la dette), CONTRACT "
        "(spécifications du contrat), INDEX_PROVIDER, CENTRAL_BANK, MARKET (place de cotation)"
    )
    label: str = Field(examples=["Relations investisseurs"])
    url: str = Field(examples=["https://investors.coca-colacompany.com/"])
    outcome: LinkOutcome | None = Field(
        description="Dernière vérification : REACHABLE, BOT_PROTECTED (le site refuse les robots), "
        "DEAD, UNREACHABLE ; vide si jamais vérifié"
    )
    checked_at: datetime | None = Field(description="Heure de la dernière vérification")


class InstrumentHistoryResponse(CamelModel):
    """D'où vient l'historique : source nommée, période, séances, page officielle."""

    source_code: str = Field(examples=["YAHOO_FINANCE"])
    source_name: str = Field(examples=["Yahoo Finance"])
    source_url: str | None
    is_synthetic: bool = Field(description="Vrai : historique généré, aucune donnée réelle")
    first_day: date
    last_day: date
    sessions: int = Field(description="Nombre de séances de l'historique")
    updated_at: datetime | None = Field(description="Dernière écriture de l'historique (UTC)")
    official_page: OfficialLinkResponse | None = Field(
        description="Page officielle où consulter cet historique, quand elle existe"
    )


class LogoCreditResponse(CamelModel):
    kind: LogoKind = Field(
        description="Logo de la société, drapeau ou image de la matière première"
    )
    licence: str = Field(examples=["Public domain"])
    author: str | None
    source_page: str = Field(description="Sa page sur Wikimedia Commons")


class InstrumentDetail(InstrumentSummary):
    description: str = Field(description="Explication en une phrase, affichée sur la fiche")
    market: MarketResponse
    reference_price: ReferencePriceResponse = Field(
        description="Prix de départ quand aucun historique n'est importé, et sa source"
    )
    equity: EquityProfile | None
    bond: BondTerms | None
    currency_pair: CurrencyPairTerms | None
    commodity: CommodityTerms | None
    fund: FundTerms | None = Field(default=None, description="Pour un ETF seulement")
    official_links: list[OfficialLinkResponse] = Field(
        description="Pages officielles de l'émetteur, du contrat, de l'indice, des banques "
        "centrales et de la place, avec leur dernière vérification (vérifiées chaque semaine)"
    )
    link_note: str | None = Field(description="Pourquoi le site de l'émetteur manque ; vide sinon")
    history: InstrumentHistoryResponse | None = Field(description="Vide sans historique")
    logo: LogoCreditResponse | None = Field(
        default=None,
        description="D'où vient sa petite image (logo, drapeau, matière première) ; vide : "
        "monogramme (EXT-65)",
    )


def to_market_response(view: MarketView) -> MarketResponse:
    location = view.market.location
    return MarketResponse(
        code=view.market.code,
        name=view.market.name,
        city=None if location is None else location.city,
        latitude=None if location is None else location.latitude,
        longitude=None if location is None else location.longitude,
        reference_symbol=view.market.reference_symbol,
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
        upcoming_calendar_days=[
            CalendarDayResponse(
                day=day.day,
                is_closed=day.is_closed,
                closes_at=None
                if day.closes_at is None
                else datetime.combine(
                    day.day, day.closes_at, view.market.schedule.timezone
                ).astimezone(UTC),
            )
            for day in view.upcoming_days
        ],
        calendar_source=view.market.calendar_source,
        calendar_until=view.market.calendar_until,
        schedule_note=view.market.schedule_note,
    )


# Servis par Nginx depuis un cache partagé, qui relaie au gateway la route publique des logos au
# premier passage seulement (AUD-11, EXT-241) : une classe n'use plus le quota de son adresse IP
LOGO_PATH = "/logos"


def logo_url_of(instrument: Instrument) -> str | None:
    return f"{LOGO_PATH}/{instrument.symbol}" if instrument.has_logo else None


def to_instrument_summary(instrument: Instrument) -> InstrumentSummary:
    route = instrument.quote_route
    sector = instrument.sector
    return InstrumentSummary(
        symbol=instrument.symbol,
        name=instrument.name,
        asset_class=instrument.asset_class,
        market_code=instrument.market_code,
        currency=instrument.currency,
        tick_size=instrument.tick_size,
        lot_size=instrument.lot_size,
        is_tradable=instrument.is_tradable,
        quote_provider=None if route is None else route.provider,
        quote_delay_minutes=None if route is None else route.delay_minutes,
        simulated_reason=simulated_reason(instrument),
        logo_url=logo_url_of(instrument),
        sector=sector,
        sector_label=None if sector is None else SECTOR_LABELS[sector],
        is_etf=instrument.is_etf,
        is_featured=instrument.is_featured,
    )


_SUMMARY_LIST = TypeAdapter(list[InstrumentSummary])


def instrument_summaries_json(instruments: list[Instrument]) -> bytes:
    """Le catalogue en JSON, tel que FastAPI l'écrit pour une réponse `list[InstrumentSummary]`
    (noms en camelCase, décimaux en texte)."""
    return _SUMMARY_LIST.dump_json([to_instrument_summary(item) for item in instruments])


def _optional_text(attributes: Mapping[str, object], key: str) -> str | None:
    value = attributes.get(key)
    return str(value) if value else None


def to_equity_profile(view: InstrumentView) -> EquityProfile | None:
    """Profil d'une action : secteur commun, identifiants (Wikidata) et indices (ADR-016)."""
    instrument = view.instrument
    if instrument.asset_class is not AssetClass.EQUITY or instrument.sector is None:
        return None
    attributes = instrument.attributes
    return EquityProfile(
        sector=instrument.sector,
        sector_label=SECTOR_LABELS[instrument.sector],
        sector_source=_optional_text(attributes, "sectorSource"),
        activity=_optional_text(attributes, "sector"),
        isin=_optional_text(attributes, "isin"),
        lei=_optional_text(attributes, "lei"),
        index_lists=[
            IndexListResponse(code=item.code, name=item.name, source_url=item.source_url)
            for item in view.index_lists
        ],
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
        reference_price=ReferencePriceResponse(
            value=view.reference.value, as_of=view.reference.as_of, source=view.reference.source
        ),
        equity=to_equity_profile(view),
        bond=BondTerms.model_validate(attributes) if asset_class is AssetClass.BOND else None,
        currency_pair=(
            CurrencyPairTerms.model_validate(attributes)
            if asset_class is AssetClass.FOREX
            else None
        ),
        commodity=CommodityTerms.model_validate(attributes)
        if asset_class is AssetClass.COMMODITY
        else None,
        fund=FundTerms.model_validate(attributes) if instrument.is_etf else None,
        official_links=[to_official_link(checked) for checked in view.origin.links],
        link_note=view.origin.link_note,
        history=None if view.origin.history is None else to_history_response(view.origin.history),
        logo=None if view.logo is None else to_logo_credit_response(view.logo),
    )


def to_logo_credit_response(credit: LogoCredit) -> LogoCreditResponse:
    return LogoCreditResponse(
        kind=credit.kind,
        licence=credit.licence,
        author=credit.author,
        source_page=credit.source_page,
    )


def to_official_link(checked: CheckedLink) -> OfficialLinkResponse:
    return OfficialLinkResponse(
        kind=checked.link.kind,
        label=checked.link.label,
        url=checked.link.url,
        outcome=None if checked.check is None else checked.check.outcome,
        checked_at=None if checked.check is None else checked.check.checked_at,
    )


def to_history_response(history: HistoryOrigin) -> InstrumentHistoryResponse:
    page = history.official_page
    return InstrumentHistoryResponse(
        source_code=history.source.code,
        source_name=history.source.name,
        source_url=history.source.url,
        is_synthetic=history.is_synthetic,
        first_day=history.first_day,
        last_day=history.last_day,
        sessions=history.sessions,
        updated_at=history.updated_at,
        official_page=None if page is None else to_official_link(page),
    )


class SessionSummaryResponse(CamelModel):
    open_places: int = Field(
        description="Marchés en séance maintenant : places boursières, changes, emprunts d'État "
        "et contrats à terme (ADR-108 D1)",
        examples=[6],
    )
    total_places: int = Field(description="Marchés suivis", examples=[21])
    tradable_now: int = Field(
        description="Instruments dont la place est en séance maintenant (indices exclus)",
        examples=[48],
    )
    tradable_total: int = Field(description="Instruments négociables du catalogue", examples=[61])
    is_schedule_enforced: bool = Field(
        description="Faux quand les horaires de séance sont ignorés : tout se négocie à toute heure"
    )


def to_session_summary_response(summary: SessionSummary) -> SessionSummaryResponse:
    return SessionSummaryResponse(
        open_places=summary.open_places,
        total_places=summary.total_places,
        tradable_now=summary.tradable_now,
        tradable_total=summary.tradable_total,
        is_schedule_enforced=summary.is_schedule_enforced,
    )


class FacetCountResponse(CamelModel):
    value: str = Field(
        description="Valeur du filtre (classe, place, secteur, devise, ou sens UP / DOWN)"
    )
    count: int = Field(description="Instruments qu'elle donnerait, avec les autres filtres choisis")


class CatalogueFacetsResponse(CamelModel):
    asset_classes: list[FacetCountResponse]
    markets: list[FacetCountResponse]
    sectors: list[FacetCountResponse]
    currencies: list[FacetCountResponse]
    tradable_now: int = Field(
        description="Instruments négociables maintenant, avec les autres filtres choisis"
    )
    day_moves: list[FacetCountResponse] = Field(
        description="Instruments en hausse (UP) et en baisse (DOWN) depuis la clôture de la veille"
    )
    price_natures: list[FacetCountResponse] = Field(
        default_factory=list,
        description="Nature de la valeur affichée : OFFICIAL, DELAYED, COMPUTED, SIMULATED "
        "(EXT-60)",
    )


class InstrumentPageResponse(CamelModel):
    items: list[InstrumentSummary]
    page: int = Field(description="Numéro de la page, à partir de 0")
    size: int
    total_count: int = Field(description="Instruments qui passent les filtres, toutes pages")
    facets: CatalogueFacetsResponse = Field(
        description="Options de chaque filtre, comptées avec les autres filtres choisis"
    )
    real_share: float = Field(
        default=0.0,
        description="Part de tout le catalogue actif (sans filtre) dont la valeur affichée est "
        "réelle : officielle, différée ou calculée, de 0 à 1 (EXT-60)",
        examples=[0.933],
    )


def _facet_counts(counts: list[FacetCount]) -> list[FacetCountResponse]:
    return [FacetCountResponse(value=item.value, count=item.count) for item in counts]


def to_instrument_page(
    page: InstrumentPage, facets: CatalogueFacets, real_share: float = 0.0
) -> InstrumentPageResponse:
    return InstrumentPageResponse(
        items=[to_instrument_summary(item) for item in page.items],
        page=page.page,
        size=page.size,
        total_count=page.total_count,
        facets=CatalogueFacetsResponse(
            asset_classes=_facet_counts(facets.asset_classes),
            markets=_facet_counts(facets.markets),
            sectors=_facet_counts(facets.sectors),
            currencies=_facet_counts(facets.currencies),
            tradable_now=facets.tradable_now,
            day_moves=_facet_counts(facets.day_moves),
            price_natures=_facet_counts(facets.price_natures),
        ),
        real_share=real_share,
    )
