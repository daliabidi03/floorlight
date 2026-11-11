"""Schémas du résumé des marchés de la page d'accueil (refonte visuelle 2, ADR-022 D2).

Valeurs en nombres : ce sont des cours et des mesures affichés, jamais des montants d'un
portefeuille (ceux-ci restent en décimal exact chez core-api).
"""

from datetime import UTC, date, datetime, time
from decimal import Decimal

from pydantic import Field

from app.domain.instrument import AssetClass
from app.domain.market_overview import OverviewPeriod, Ranking
from app.domain.quote_route import PROVIDER_NAMES, QuoteProvider
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import LOGO_PATH, CamelModel
from app.services.data_source_repository import DataSource
from app.services.market_overview_service import (
    ItemKind,
    MarketSummary,
    Movers,
    OverviewItem,
)
from app.services.strategy_showcase import Showcase


class OverviewPointResponse(CamelModel):
    at: datetime = Field(description="Instant du point (minuit UTC pour une séance journalière)")
    value: float


class OverviewItemResponse(CamelModel):
    symbol: str = Field(examples=["SPX"])
    name: str
    kind: ItemKind
    asset_class: AssetClass | None
    market_code: str | None
    unit: str = Field(description="Devise de cotation, ou « % » pour un taux")
    is_restricted: bool = Field(
        description="Réservé aux inscrits : les conditions de son fournisseur ne permettent pas "
        "de l'afficher à un visiteur (ADR-015 D2) ; aucun chiffre n'est donné"
    )
    provider: QuoteProvider | None = Field(
        description="Fournisseur de ses cotations ; aucun : simulé"
    )
    provider_name: str | None
    last_value: float | None
    last_day: date | None
    start_value: float | None = Field(description="Valeur au départ de la période")
    change: float | None = Field(
        description="Écart avec le départ, dans l'unité (en points de pourcentage pour un taux)"
    )
    change_ratio: float | None = Field(description="Variation simple (F-MKT-19)")
    volatility: float | None = Field(
        description="1 jour : amplitude de la séance (F-MKT-20) ; sinon volatilité annualisée "
        "(F-MKT-21)"
    )
    relative_volume: float | None = Field(description="Activité relative (F-MKT-22)")
    is_shorter_than_period: bool
    has_synthetic_history: bool
    logo_url: str | None = Field(
        description="Petite image de l'instrument (EXT-65) ; aucune : monogramme à l'écran"
    )
    points: list[OverviewPointResponse]
    sources: list[DataSourceResponse]


class MoversResponse(CamelModel):
    period: OverviewPeriod
    asset_class: AssetClass | None
    market_code: str | None
    measured: int = Field(description="Instruments classés")
    restricted: int = Field(description="Instruments de la sélection réservés aux inscrits")
    measured_at: datetime | None = Field(
        description="Heure du relevé des mesures de période ; les variations suivent le direct"
    )
    gainers: list[OverviewItemResponse]
    losers: list[OverviewItemResponse]
    most_active: list[OverviewItemResponse]
    most_volatile: list[OverviewItemResponse]


class MarketSummaryResponse(CamelModel):
    period: OverviewPeriod
    measured_at: datetime | None
    indices: list[OverviewItemResponse]
    indicators: list[OverviewItemResponse]


def _logo_url(item: OverviewItem) -> str | None:
    """L'image de l'élément : la sienne, ou celle qui le représente (le drapeau d'un taux)."""
    if item.logo_symbol is not None:
        return f"{LOGO_PATH}/{item.logo_symbol}"
    return f"{LOGO_PATH}/{item.symbol}" if item.has_logo else None


def to_item_response(item: OverviewItem) -> OverviewItemResponse:
    return OverviewItemResponse(
        symbol=item.symbol,
        name=item.name,
        kind=item.kind,
        asset_class=item.asset_class,
        market_code=item.market_code,
        unit=item.unit,
        is_restricted=item.is_restricted,
        provider=item.provider,
        provider_name=None if item.provider is None else PROVIDER_NAMES[item.provider],
        last_value=item.last_value,
        last_day=item.last_day,
        start_value=item.start_value,
        change=item.change,
        change_ratio=item.change_ratio,
        volatility=item.volatility,
        relative_volume=item.relative_volume,
        is_shorter_than_period=item.is_shorter_than_period,
        has_synthetic_history=item.has_synthetic_history,
        logo_url=_logo_url(item),
        points=[OverviewPointResponse(at=point.at, value=point.value) for point in item.points],
        sources=[to_source_response(source) for source in item.sources],
    )


def to_movers_response(movers: Movers) -> MoversResponse:
    def listed(ranking: Ranking) -> list[OverviewItemResponse]:
        return [to_item_response(item) for item in movers.rankings[ranking]]

    return MoversResponse(
        period=movers.period,
        asset_class=movers.asset_class,
        market_code=movers.market_code,
        measured=movers.measured,
        restricted=movers.restricted,
        measured_at=movers.measured_at,
        gainers=listed(Ranking.GAINERS),
        losers=listed(Ranking.LOSERS),
        most_active=listed(Ranking.MOST_ACTIVE),
        most_volatile=listed(Ranking.MOST_VOLATILE),
    )


def to_summary_response(summary: MarketSummary) -> MarketSummaryResponse:
    return MarketSummaryResponse(
        period=summary.period,
        measured_at=summary.measured_at,
        indices=[to_item_response(item) for item in summary.indices],
        indicators=[to_item_response(item) for item in summary.indicators],
    )


class ShowcaseStrategyResponse(CamelModel):
    template_id: str = Field(examples=["moving-average-crossover"])
    name: str
    description: str
    total_return: float
    annualized_return: float | None
    sharpe_ratio: float | None
    max_drawdown: float = Field(description="Baisse maximale, positive (0,25 = -25 %)")
    trade_count: int
    points: list[OverviewPointResponse] = Field(description="Valeur en base 100 (F-STR-04)")


class StrategyShowcaseResponse(CamelModel):
    symbol: str
    instrument_name: str
    currency: str
    first_day: date
    last_day: date
    initial_capital: Decimal
    is_synthetic: bool
    execution_parameters_version: int
    computed_at: datetime
    strategies: list[ShowcaseStrategyResponse]
    sources: list[DataSourceResponse]


def to_showcase_response(
    showcase: Showcase, instrument_name: str, sources: list[DataSource]
) -> StrategyShowcaseResponse:
    return StrategyShowcaseResponse(
        symbol=showcase.symbol,
        instrument_name=instrument_name,
        currency=showcase.currency,
        first_day=showcase.first_day,
        last_day=showcase.last_day,
        initial_capital=showcase.initial_capital,
        is_synthetic=showcase.is_synthetic,
        execution_parameters_version=showcase.execution_parameters_version,
        computed_at=showcase.computed_at,
        strategies=[
            ShowcaseStrategyResponse(
                template_id=strategy.template_id,
                name=strategy.name,
                description=strategy.description,
                total_return=strategy.total_return,
                annualized_return=strategy.annualized_return,
                sharpe_ratio=strategy.sharpe_ratio,
                max_drawdown=strategy.max_drawdown,
                trade_count=strategy.trade_count,
                points=[
                    OverviewPointResponse(
                        at=datetime.combine(day, time(0), tzinfo=UTC), value=value
                    )
                    for day, value in strategy.points
                ],
            )
            for strategy in showcase.strategies
        ],
        sources=[to_source_response(source) for source in sources],
    )
