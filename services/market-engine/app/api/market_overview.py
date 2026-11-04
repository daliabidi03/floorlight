"""Résumé des marchés de la page d'accueil (refonte visuelle 2, ADR-022 D1 et D2).

Deux portes, une seule logique :
- `/overview/**`, pour un utilisateur connecté (`market:read`) : tous les instruments ;
- `/public/overview/**`, pour un visiteur : seuls les instruments simulés et les obligations
  calculées sur les courbes officielles ont des chiffres ; ceux d'un fournisseur tiers sont nommés,
  sans aucun chiffre (ADR-015 D2).
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query

from app.api.dependencies import (
    Catalogue,
    DataSources,
    MarketOverview,
    PublicResponses,
    StrategyShowcases,
)
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.api.public_cache import PRICES_MAX_AGE_SECONDS, REFERENCE_MAX_AGE_SECONDS, cached_publicly
from app.core.config import API_PREFIX
from app.domain.instrument import SYMBOL_PATTERN, AssetClass
from app.domain.market_overview import OverviewPeriod
from app.schemas.market_overview import (
    MarketSummaryResponse,
    MoversResponse,
    OverviewItemResponse,
    StrategyShowcaseResponse,
    to_item_response,
    to_movers_response,
    to_showcase_response,
    to_summary_response,
)
from app.services.errors import NotFoundError
from app.services.strategy_showcase import Audience
from floorlight_auth import PERMISSION_RESPONSES, require_permission

MARKET_CODE_PATTERN = r"^[A-Z][A-Z_]{1,29}$"
DEFAULT_MOVERS = 8
MAX_MOVERS = 20

PeriodQuery = Annotated[OverviewPeriod, Query(description="Période : 1 jour à tout l'historique")]
AssetClassQuery = Annotated[AssetClass | None, Query(alias="assetClass")]
MarketCodeQuery = Annotated[str | None, Query(alias="marketCode", pattern=MARKET_CODE_PATTERN)]
LimitQuery = Annotated[int, Query(ge=1, le=MAX_MOVERS)]
SymbolPath = Annotated[
    str, Path(pattern=SYMBOL_PATTERN.pattern, description="Symbole, ou US10Y / DE10Y")
]

router = APIRouter(
    prefix=f"{API_PREFIX}/overview",
    tags=["Résumé des marchés"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)
public_router = APIRouter(prefix=f"{API_PREFIX}/public/overview", tags=["Public"])

# Sépare les réponses des connectés de celles des visiteurs, qui ne voient pas les mêmes cours
SIGNED_IN = "signed-in"


@router.get(
    "/summary",
    operation_id="getMarketSummary",
    summary="Indices majeurs, dinar, euro, or, pétrole et taux à 10 ans, sur une période",
    response_model=MarketSummaryResponse,
    responses=VALIDATION_RESPONSES,
)
def get_summary(
    overview: MarketOverview,
    responses: PublicResponses,
    period: PeriodQuery = OverviewPeriod.ONE_DAY,
) -> MarketSummaryResponse:
    # La même réponse pour tous les connectés, sans donnée personnelle : gardée comme une publique
    return responses.get_or_compute(
        ("summary", period, SIGNED_IN),
        PRICES_MAX_AGE_SECONDS,
        lambda: to_summary_response(overview.summary(period, is_public=False)),
    )


@router.get(
    "/movers",
    operation_id="listMarketMovers",
    summary="Plus fortes hausses et baisses, plus actifs, plus volatils, sur une période",
    response_model=MoversResponse,
    responses=VALIDATION_RESPONSES,
)
def list_movers(
    overview: MarketOverview,
    responses: PublicResponses,
    period: PeriodQuery = OverviewPeriod.ONE_DAY,
    asset_class: AssetClassQuery = None,
    market_code: MarketCodeQuery = None,
    limit: LimitQuery = DEFAULT_MOVERS,
) -> MoversResponse:
    # Calcul sur tout le catalogue : deux appels en parallèle bloquaient tout le service 45 s
    return responses.get_or_compute(
        ("movers", period, asset_class, market_code, limit, SIGNED_IN),
        PRICES_MAX_AGE_SECONDS,
        lambda: to_movers_response(
            overview.movers(period, asset_class, market_code, limit, is_public=False)
        ),
    )


@router.get(
    "/series/{symbol}",
    operation_id="getOverviewSeries",
    summary="Courbe d'un instrument ou d'un taux à 10 ans sur une période (grand graphique)",
    response_model=OverviewItemResponse,
    responses={**NOT_FOUND_RESPONSES, **VALIDATION_RESPONSES},
)
def get_series(
    overview: MarketOverview, symbol: SymbolPath, period: PeriodQuery = OverviewPeriod.ONE_DAY
) -> OverviewItemResponse:
    return to_item_response(overview.series(symbol, period, is_public=False))


@public_router.get(
    "/summary",
    operation_id="getPublicMarketSummary",
    summary="Résumé des marchés d'un visiteur : chiffres des sources affichables publiquement",
    response_model=MarketSummaryResponse,
    responses=VALIDATION_RESPONSES,
    dependencies=[cached_publicly(PRICES_MAX_AGE_SECONDS)],
)
def get_public_summary(
    overview: MarketOverview,
    responses: PublicResponses,
    period: PeriodQuery = OverviewPeriod.ONE_DAY,
) -> MarketSummaryResponse:
    return responses.get_or_compute(
        ("summary", period),
        PRICES_MAX_AGE_SECONDS,
        lambda: to_summary_response(overview.summary(period, is_public=True)),
    )


@public_router.get(
    "/movers",
    operation_id="listPublicMarketMovers",
    summary="Classements d'un visiteur : instruments simulés et obligations officielles",
    response_model=MoversResponse,
    responses=VALIDATION_RESPONSES,
    dependencies=[cached_publicly(PRICES_MAX_AGE_SECONDS)],
)
def list_public_movers(
    overview: MarketOverview,
    responses: PublicResponses,
    period: PeriodQuery = OverviewPeriod.ONE_DAY,
    asset_class: AssetClassQuery = None,
    market_code: MarketCodeQuery = None,
    limit: LimitQuery = DEFAULT_MOVERS,
) -> MoversResponse:
    return responses.get_or_compute(
        ("movers", period, asset_class, market_code, limit),
        PRICES_MAX_AGE_SECONDS,
        lambda: to_movers_response(
            overview.movers(period, asset_class, market_code, limit, is_public=True)
        ),
    )


@public_router.get(
    "/series/{symbol}",
    operation_id="getPublicOverviewSeries",
    summary="Courbe d'un instrument affichable publiquement, ou d'un taux à 10 ans",
    response_model=OverviewItemResponse,
    responses={**NOT_FOUND_RESPONSES, **VALIDATION_RESPONSES},
    dependencies=[cached_publicly(PRICES_MAX_AGE_SECONDS)],
)
def get_public_series(
    overview: MarketOverview,
    responses: PublicResponses,
    symbol: SymbolPath,
    period: PeriodQuery = OverviewPeriod.ONE_DAY,
) -> OverviewItemResponse:
    return responses.get_or_compute(
        ("series", symbol, period),
        PRICES_MAX_AGE_SECONDS,
        lambda: to_item_response(overview.series(symbol, period, is_public=True)),
    )


@router.get(
    "/strategies",
    operation_id="getStrategyShowcase",
    summary="Les stratégies de la bibliothèque testées sur cinq ans de Coca-Cola (vitrine)",
    response_model=StrategyShowcaseResponse,
    responses=NOT_FOUND_RESPONSES,
)
def get_strategy_showcase(
    showcases: StrategyShowcases, catalogue: Catalogue, sources: DataSources
) -> StrategyShowcaseResponse:
    return _showcase(Audience.SIGNED_IN, showcases, catalogue, sources)


@public_router.get(
    "/strategies",
    operation_id="getPublicStrategyShowcase",
    summary="Les stratégies de la bibliothèque testées sur cinq ans d'une obligation officielle",
    response_model=StrategyShowcaseResponse,
    responses=NOT_FOUND_RESPONSES,
    dependencies=[cached_publicly(REFERENCE_MAX_AGE_SECONDS)],
)
def get_public_strategy_showcase(
    showcases: StrategyShowcases,
    catalogue: Catalogue,
    sources: DataSources,
    responses: PublicResponses,
) -> StrategyShowcaseResponse:
    # « Pas encore calculée » est une erreur : jamais gardée, redemandée à chaque visite
    return responses.get_or_compute(
        "strategies",
        REFERENCE_MAX_AGE_SECONDS,
        lambda: _showcase(Audience.PUBLIC, showcases, catalogue, sources),
    )


def _showcase(
    audience: Audience,
    showcases: StrategyShowcases,
    catalogue: Catalogue,
    sources: DataSources,
) -> StrategyShowcaseResponse:
    showcase = showcases.find(audience)
    if showcase is None:
        raise NotFoundError(
            "SHOWCASE_NOT_READY",
            "La vitrine des stratégies est en cours de calcul ; elle est prête quelques minutes "
            "après le démarrage de la plateforme.",
        )
    names = {item.symbol: item.name for item in catalogue.search_instruments(None, None)}
    return to_showcase_response(
        showcase, names.get(showcase.symbol, showcase.symbol), sources.find_all(showcase.sources)
    )
