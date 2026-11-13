"""Les réponses de l'accueil, préparées d'avance (EXT-92, ADR-068) : leurs clés sont celles des
routes, pour que le préparateur et les lectures partagent le même instantané."""

from collections.abc import Callable, Hashable
from datetime import datetime

from sqlalchemy import Engine

from app.api.dependencies import (
    get_candle_service,
    get_economic_calendar_service,
    get_macro_service,
    get_market_overview_service,
)
from app.api.public_cache import PRICES_MAX_AGE_SECONDS, REFERENCE_MAX_AGE_SECONDS
from app.domain.instrument import AssetClass
from app.domain.market_overview import OverviewPeriod
from app.schemas.economic_calendar import to_economic_calendar_response
from app.schemas.macro import to_macro_indicators_response
from app.schemas.market_overview import to_movers_response, to_summary_response
from app.services.market_overview_service import MarketOverviewService
from app.services.snapshot_warmer import Snapshot

# Sépare les réponses des connectés de celles des visiteurs, qui ne voient pas les mêmes cours
SIGNED_IN = "signed-in"
MACRO_KEY = "macro-indicators"
# Ce que l'accueil demande : la séance, cinq lignes par classement, deux semaines de calendrier
HOME_PERIOD = OverviewPeriod.ONE_DAY
HOME_MOVERS_LIMIT = 5
HOME_CALENDAR_DAYS = 14


def summary_key(period: OverviewPeriod, is_public: bool) -> Hashable:
    return ("summary", period) if is_public else ("summary", period, SIGNED_IN)


def movers_key(
    period: OverviewPeriod,
    asset_class: AssetClass | None,
    market_code: str | None,
    limit: int,
    is_public: bool,
) -> Hashable:
    base = ("movers", period, asset_class, market_code, limit)
    return base if is_public else (*base, SIGNED_IN)


def calendar_key(days: int) -> Hashable:
    return ("economic-calendar", days)


def home_snapshots(engine: Engine, clock: Callable[[], datetime]) -> list[Snapshot]:
    """Le résumé et les classements (visiteur et connecté), l'économie et le calendrier publics."""
    overview = get_market_overview_service(engine, get_candle_service(engine))
    macro = get_macro_service(engine)
    calendar = get_economic_calendar_service(engine, clock)
    snapshots = [
        Snapshot(
            MACRO_KEY,
            REFERENCE_MAX_AGE_SECONDS,
            lambda: to_macro_indicators_response(macro.public_overview()),
        ),
        Snapshot(
            calendar_key(HOME_CALENDAR_DAYS),
            REFERENCE_MAX_AGE_SECONDS,
            lambda: to_economic_calendar_response(calendar.upcoming(HOME_CALENDAR_DAYS)),
        ),
    ]
    for is_public in (True, False):
        snapshots.append(
            Snapshot(
                summary_key(HOME_PERIOD, is_public),
                PRICES_MAX_AGE_SECONDS,
                _summary_of(overview, is_public),
            )
        )
        snapshots.append(
            Snapshot(
                movers_key(HOME_PERIOD, None, None, HOME_MOVERS_LIMIT, is_public),
                PRICES_MAX_AGE_SECONDS,
                _movers_of(overview, is_public),
            )
        )
    return snapshots


def _summary_of(overview: MarketOverviewService, is_public: bool) -> Callable[[], object]:
    return lambda: to_summary_response(overview.summary(HOME_PERIOD, is_public=is_public))


def _movers_of(overview: MarketOverviewService, is_public: bool) -> Callable[[], object]:
    return lambda: to_movers_response(
        overview.movers(HOME_PERIOD, None, None, HOME_MOVERS_LIMIT, is_public=is_public)
    )
