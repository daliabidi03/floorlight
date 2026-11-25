"""Routes publiques de la page d'accueil (refonte visuelle 2, ADR-022) : chiffres du catalogue,
recherche d'instruments et derniers titres. Publiques par exception (ADR-005 §6) : des faits
publics, sans aucun cours ; les titres viennent de flux RSS dont les conditions permettent
l'affichage sur un site, chacun cité (ADR-011)."""

from collections import Counter
from typing import Annotated

from fastapi import APIRouter, Query

from app.api.dependencies import (
    Catalogue,
    CountryIndicators,
    DataSources,
    EconomicCalendar,
    Macro,
    MarketClock,
    News,
    PublicResponses,
)
from app.api.home_snapshots import MACRO_KEY, calendar_key
from app.api.place_registry import Registry
from app.api.problems import VALIDATION_RESPONSES
from app.api.public_cache import PRICES_MAX_AGE_SECONDS, REFERENCE_MAX_AGE_SECONDS, cached_publicly
from app.core.config import API_PREFIX
from app.domain.instrument import SYMBOL_PATTERN, AssetClass
from app.schemas.candles import to_source_response
from app.schemas.economic_calendar import EconomicCalendarResponse, to_economic_calendar_response
from app.schemas.macro import MacroIndicatorsResponse, to_macro_indicators_response
from app.schemas.news import NewsResponse, to_news_response
from app.schemas.public_market import (
    AssetClassCount,
    CountryInflationResponse,
    PublicFiguresResponse,
    SearchHitResponse,
    WorldInflationResponse,
    to_official_origin,
    to_search_hit_response,
)
from app.services.data_source_repository import DataSourceRepository
from app.services.news_service import NewsQuery
from app.services.place_registry_service import PlaceRegistryService
from app.services.public_provenance import (
    BOND_SOURCE_CODES,
    catalogue_built_at,
    class_origins,
)
from app.services.world_inflation_service import WORLD_BANK_SOURCE

MAX_PUBLIC_ARTICLES = 12
MAX_SEARCH_HITS = 10
# Le calendrier de la page d'accueil : les deux semaines à venir au plus
MAX_PUBLIC_CALENDAR_DAYS = 14

router = APIRouter(prefix=f"{API_PREFIX}/public", tags=["Public"])


@router.get(
    "/figures",
    operation_id="getPublicFigures",
    summary="Chiffres du catalogue : instruments, places de cotation, sources officielles",
    response_model=PublicFiguresResponse,
    dependencies=[cached_publicly(REFERENCE_MAX_AGE_SECONDS)],
)
def get_public_figures(
    catalogue: Catalogue,
    clock: MarketClock,
    sources: DataSources,
    registry: Registry,
    responses: PublicResponses,
) -> PublicFiguresResponse:
    return responses.get_or_compute(
        "figures",
        REFERENCE_MAX_AGE_SECONDS,
        lambda: _public_figures(catalogue, clock, sources, registry),
    )


def _public_figures(
    catalogue: Catalogue,
    clock: MarketClock,
    sources: DataSourceRepository,
    registry: PlaceRegistryService,
) -> PublicFiguresResponse:
    instruments = catalogue.search_instruments(None, None)
    counts = Counter(instrument.asset_class for instrument in instruments)
    by_code = {source.code: source for source in sources.find_all(BOND_SOURCE_CODES)}
    return PublicFiguresResponse(
        instruments=len(instruments),
        tradable=sum(1 for instrument in instruments if instrument.is_tradable),
        by_asset_class=[
            AssetClassCount(
                asset_class=asset_class,
                instruments=counts[asset_class],
                origins=[
                    to_official_origin(origin)
                    for origin in class_origins(asset_class, instruments, by_code)
                ],
            )
            for asset_class in AssetClass
            if counts[asset_class] > 0
        ],
        # Les places de la page « Places boursières du monde » : un seul nombre partout (EXT-241)
        places=len(registry.places(clock())),
        official_sources=len(sources.find_official()),
        catalogue_built_at=catalogue_built_at(),
    )


@router.get(
    "/instruments/search",
    operation_id="searchPublicInstruments",
    summary="Recherche d'instruments par symbole, nom, ISIN ou secteur, sans aucun cours",
    response_model=list[SearchHitResponse],
    responses=VALIDATION_RESPONSES,
    dependencies=[cached_publicly(REFERENCE_MAX_AGE_SECONDS)],
)
def search_public_instruments(
    catalogue: Catalogue,
    q: Annotated[str, Query(min_length=1, max_length=50, description="Texte recherché")],
    limit: Annotated[int, Query(ge=1, le=MAX_SEARCH_HITS)] = 8,
) -> list[SearchHitResponse]:
    return [to_search_hit_response(hit) for hit in catalogue.search_hits(q, limit)]


@router.get(
    "/news",
    operation_id="getPublicNews",
    summary="Derniers titres des flux d'actualités, filtrés par classe d'actifs ou par instrument",
    response_model=NewsResponse,
    responses=VALIDATION_RESPONSES,
    dependencies=[cached_publicly(PRICES_MAX_AGE_SECONDS)],
)
def get_public_news(
    news: News,
    responses: PublicResponses,
    asset_class: Annotated[AssetClass | None, Query(alias="assetClass")] = None,
    symbol: Annotated[
        str | None,
        Query(pattern=SYMBOL_PATTERN.pattern, description="Titres qui citent cet instrument"),
    ] = None,
    limit: Annotated[int, Query(ge=1, le=MAX_PUBLIC_ARTICLES)] = 9,
) -> NewsResponse:
    query = NewsQuery(symbols=() if symbol is None else (symbol,), asset_class=asset_class)
    return responses.get_or_compute(
        ("news", asset_class, symbol, limit),
        PRICES_MAX_AGE_SECONDS,
        lambda: to_news_response(news.headlines(limit, query)),
    )


@router.get(
    "/world-inflation",
    operation_id="getWorldInflation",
    summary="Dernière inflation publiée de chaque pays (Banque mondiale), pour la carte du monde",
    response_model=WorldInflationResponse,
    dependencies=[cached_publicly(REFERENCE_MAX_AGE_SECONDS)],
)
def get_world_inflation(
    indicators: CountryIndicators, sources: DataSources, responses: PublicResponses
) -> WorldInflationResponse:
    return responses.get_or_compute(
        "world-inflation", REFERENCE_MAX_AGE_SECONDS, lambda: _world_inflation(indicators, sources)
    )


def _world_inflation(indicators: CountryIndicators, sources: DataSources) -> WorldInflationResponse:
    rows = indicators.inflation()
    found = sources.find_all([WORLD_BANK_SOURCE])
    source = found[0] if found else None
    return WorldInflationResponse(
        countries=[
            CountryInflationResponse(
                country_code=row.inflation.country_code,
                numeric_code=row.numeric_code,
                country_name=row.french_name,
                year=row.inflation.year,
                percent=row.inflation.percent,
            )
            for row in rows
        ],
        latest_year=max((row.inflation.year for row in rows), default=None),
        retrieved_at=max((row.retrieved_at for row in rows), default=None),
        source=None if source is None else to_source_response(source),
    )


@router.get(
    "/economic-calendar",
    operation_id="getPublicEconomicCalendar",
    summary="Publications officielles et décisions des banques centrales des jours à venir",
    response_model=EconomicCalendarResponse,
    responses=VALIDATION_RESPONSES,
    dependencies=[cached_publicly(REFERENCE_MAX_AGE_SECONDS)],
)
def get_public_economic_calendar(
    calendar: EconomicCalendar,
    responses: PublicResponses,
    days: Annotated[int, Query(ge=1, le=MAX_PUBLIC_CALENDAR_DAYS)] = 7,
) -> EconomicCalendarResponse:
    return responses.get_or_compute(
        calendar_key(days),
        REFERENCE_MAX_AGE_SECONDS,
        lambda: to_economic_calendar_response(calendar.upcoming(days)),
    )


@router.get(
    "/macro-indicators",
    operation_id="getPublicMacroIndicators",
    summary="Derniers chiffres macroéconomiques officiels, sans ceux réservés par leur source",
    response_model=MacroIndicatorsResponse,
    dependencies=[cached_publicly(REFERENCE_MAX_AGE_SECONDS)],
)
def get_public_macro_indicators(
    macro: Macro, responses: PublicResponses
) -> MacroIndicatorsResponse:
    return responses.get_or_compute(
        MACRO_KEY,
        REFERENCE_MAX_AGE_SECONDS,
        lambda: to_macro_indicators_response(macro.public_overview()),
    )
