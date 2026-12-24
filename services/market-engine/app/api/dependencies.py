"""Dépendances FastAPI partagées par les routes : elles lisent ce que `create_app` a préparé."""

from collections.abc import Callable
from datetime import datetime
from typing import Annotated

from fastapi import Depends, Request
from redis import Redis
from sqlalchemy import Engine

from app.core.config import Settings
from app.core.database import DatabaseProbe
from app.services.backtest_repository import BacktestRepository
from app.services.backtest_service import BacktestService
from app.services.candle_repository import CandleRepository
from app.services.candle_service import CandleService
from app.services.catalogue_cache import CatalogueCache
from app.services.catalogue_repository import CatalogueRepository
from app.services.catalogue_service import CatalogueService
from app.services.curve_lab_service import CurveLabService
from app.services.data_refresh_service import DataRefreshService
from app.services.data_source_admin_service import DataSourceAdminService
from app.services.data_source_repository import DataSourceRepository
from app.services.economic_calendar_service import EconomicCalendarService
from app.services.economic_event_repository import EconomicEventRepository
from app.services.engine_settings_service import EngineSettingsService
from app.services.execution_parameters_service import ExecutionParametersService
from app.services.execution_service import ExecutionService
from app.services.fundamentals_repository import FundamentalsRepository
from app.services.fundamentals_service import FundamentalsService, RedisLatestQuotes
from app.services.game_room_admin_service import GameRoomAdministration
from app.services.game_room_repository import GameRoomRepository
from app.services.game_room_service import GameRoomService
from app.services.hedge_lab_service import HedgeLabService
from app.services.history_coverage_service import HistoryCoverageService
from app.services.indicator_service import IndicatorService
from app.services.instrument_admin_service import InstrumentAdminService
from app.services.instrument_logo_repository import InstrumentLogoRepository
from app.services.islamic_screening_service import IslamicScreeningService
from app.services.link_check_repository import LinkCheckRepository
from app.services.live_strategy_service import LiveStrategyService
from app.services.macro_repository import MacroRepository
from app.services.macro_service import MacroService
from app.services.market_overview_service import MarketOverviewService
from app.services.market_pulse_service import MarketPulseService
from app.services.market_status_service import MarketStatusService
from app.services.model_parameters_service import ModelParametersService
from app.services.news_feed_admin_service import NewsFeedAdminService
from app.services.news_repository import NewsRepository
from app.services.news_service import NewsService
from app.services.official_curve_repository import OfficialCurveRepository
from app.services.official_report_repository import OfficialReportRepository
from app.services.option_lab_service import OptionLabService
from app.services.order_book_service import OrderBookService
from app.services.pairs_backtest_repository import PairsBacktestRepository
from app.services.pairs_backtest_service import PairsBacktestService
from app.services.performance_service import PerformanceService
from app.services.period_statistics_repository import PeriodStatisticsRepository
from app.services.placement_repository import PlacementRepository
from app.services.placement_service import PlacementService
from app.services.platform_pulse import PlatformPulseReader
from app.services.price_move_service import PriceMoveService
from app.services.public_catalogue_service import PublicCatalogueService
from app.services.public_demo_service import PublicDemoService
from app.services.public_response_cache import PublicResponseCache
from app.services.real_history_service import RealHistoryService
from app.services.reference_repository import ReferenceRepository
from app.services.risk_history import RiskHistoryLoader
from app.services.risk_service import RiskService
from app.services.scenario_admin_service import ScenarioAdminService
from app.services.scenario_repository import ScenarioRepository
from app.services.scenario_service import ScenarioService
from app.services.simulation_repository import SimulationRepository
from app.services.strategy_showcase import StrategyShowcaseRepository
from app.services.strategy_study_repository import StrategyStudyRepository
from app.services.strategy_study_service import StrategyStudyService
from app.services.structured_product_service import StructuredProductService
from app.services.world_inflation_service import CountryIndicatorRepository
from floorlight_jobs import JobRepository


def get_app_settings(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


def get_database_probe(request: Request) -> DatabaseProbe:
    probe: DatabaseProbe = request.app.state.database_probe
    return probe


def get_database_engine(request: Request) -> Engine:
    engine: Engine = request.app.state.database_engine
    return engine


def get_redis(request: Request) -> Redis:
    redis: Redis = request.app.state.redis
    return redis


def get_clock(request: Request) -> Callable[[], datetime]:
    """Horloge du service (UTC) ; remplacée par une horloge fixe dans les tests."""
    clock: Callable[[], datetime] = request.app.state.clock
    return clock


def get_public_responses(request: Request) -> PublicResponseCache:
    cache: PublicResponseCache = request.app.state.public_responses
    return cache


def get_catalogue_service(
    request: Request, engine: Annotated[Engine, Depends(get_database_engine)]
) -> CatalogueService:
    cache: CatalogueCache = request.app.state.catalogue_cache
    return CatalogueService(
        CatalogueRepository(engine),
        LinkCheckRepository(engine),
        CandleRepository(engine),
        DataSourceRepository(engine),
        cache,
        InstrumentLogoRepository(engine),
    )


def get_market_status_service(
    redis: Annotated[Redis, Depends(get_redis)],
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> MarketStatusService:
    return MarketStatusService(redis, SimulationRepository(engine))


def get_market_clock(
    status: Annotated[MarketStatusService, Depends(get_market_status_service)],
    clock: Annotated[Callable[[], datetime], Depends(get_clock)],
) -> Callable[[], datetime]:
    """Heure des marchés : virtuelle en mode Rejeu (états des places au même instant que les
    prix rejoués), réelle sinon."""

    def market_time() -> datetime:
        now = clock()
        return status.current(now).market_time(now)

    return market_time


def get_engine_settings_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> EngineSettingsService:
    return EngineSettingsService(engine)


def get_model_parameters_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> ModelParametersService:
    return ModelParametersService(engine)


def get_candle_service(engine: Annotated[Engine, Depends(get_database_engine)]) -> CandleService:
    return CandleService(
        CandleRepository(engine),
        CatalogueRepository(engine),
        SimulationRepository(engine),
        DataSourceRepository(engine),
    )


def get_indicator_service(
    candles: Annotated[CandleService, Depends(get_candle_service)],
) -> IndicatorService:
    return IndicatorService(candles)


def get_macro_service(engine: Annotated[Engine, Depends(get_database_engine)]) -> MacroService:
    return MacroService(MacroRepository(engine), DataSourceRepository(engine))


def get_public_demo_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> PublicDemoService:
    return PublicDemoService(
        CatalogueRepository(engine),
        SimulationRepository(engine),
        ExecutionParametersService(engine),
    )


def get_real_history_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> RealHistoryService:
    return RealHistoryService(
        CandleRepository(engine), CatalogueRepository(engine), DataSourceRepository(engine)
    )


def get_history_coverage_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> HistoryCoverageService:
    return HistoryCoverageService(CandleRepository(engine), DataSourceRepository(engine))


def get_data_source_repository(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> DataSourceRepository:
    return DataSourceRepository(engine)


def get_platform_pulse(request: Request) -> PlatformPulseReader:
    reader: PlatformPulseReader = request.app.state.platform_pulse
    return reader


def get_economic_calendar_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    clock: Annotated[Callable[[], datetime], Depends(get_clock)],
) -> EconomicCalendarService:
    return EconomicCalendarService(
        EconomicEventRepository(engine), DataSourceRepository(engine), clock
    )


def get_latest_quotes(redis: Annotated[Redis, Depends(get_redis)]) -> RedisLatestQuotes:
    return RedisLatestQuotes(redis)


def get_public_catalogue_service(
    catalogue: Annotated[CatalogueService, Depends(get_catalogue_service)],
    quotes: Annotated[RedisLatestQuotes, Depends(get_latest_quotes)],
    candles: Annotated[CandleService, Depends(get_candle_service)],
) -> PublicCatalogueService:
    return PublicCatalogueService(catalogue, quotes, candles)


def get_fundamentals_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    redis: Annotated[Redis, Depends(get_redis)],
    market_time: Annotated[Callable[[], datetime], Depends(get_market_clock)],
) -> FundamentalsService:
    return FundamentalsService(
        CatalogueRepository(engine),
        FundamentalsRepository(engine),
        MacroRepository(engine),
        DataSourceRepository(engine),
        RedisLatestQuotes(redis),
        ReferenceRepository(engine),
        market_time,
        OfficialCurveRepository(engine),
        OfficialReportRepository(engine),
    )


def get_news_feed_admin_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> NewsFeedAdminService:
    return NewsFeedAdminService(engine)


def get_instrument_admin_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> InstrumentAdminService:
    return InstrumentAdminService(engine)


def get_data_source_admin_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    clock: Annotated[Callable[[], datetime], Depends(get_clock)],
) -> DataSourceAdminService:
    return DataSourceAdminService(engine, clock)


def get_data_refresh_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> DataRefreshService:
    return DataRefreshService(engine)


def get_execution_parameters_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> ExecutionParametersService:
    return ExecutionParametersService(engine)


def get_execution_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    parameters: Annotated[ExecutionParametersService, Depends(get_execution_parameters_service)],
) -> ExecutionService:
    return ExecutionService(CatalogueRepository(engine), SimulationRepository(engine), parameters)


def get_order_book_service(
    executions: Annotated[ExecutionService, Depends(get_execution_service)],
    quotes: Annotated[RedisLatestQuotes, Depends(get_latest_quotes)],
    candles: Annotated[CandleService, Depends(get_candle_service)],
) -> OrderBookService:
    return OrderBookService(executions, quotes, candles)


def get_backtest_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    executions: Annotated[ExecutionService, Depends(get_execution_service)],
    clock: Annotated[Callable[[], datetime], Depends(get_clock)],
) -> BacktestService:
    return BacktestService(
        JobRepository(engine),
        BacktestRepository(engine),
        CandleRepository(engine),
        executions,
        StrategyStudyRepository(engine),
        clock,
    )


def get_curve_lab_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    market_time: Annotated[Callable[[], datetime], Depends(get_market_clock)],
) -> CurveLabService:
    return CurveLabService(
        CatalogueRepository(engine), OfficialCurveRepository(engine), market_time
    )


def get_islamic_screening_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    fundamentals: Annotated[FundamentalsService, Depends(get_fundamentals_service)],
) -> IslamicScreeningService:
    return IslamicScreeningService(engine, CatalogueRepository(engine), fundamentals)


def get_live_strategy_service(
    backtests: Annotated[BacktestService, Depends(get_backtest_service)],
    status: Annotated[MarketStatusService, Depends(get_market_status_service)],
    market_clock: Annotated[Callable[[], datetime], Depends(get_market_clock)],
    clock: Annotated[Callable[[], datetime], Depends(get_clock)],
) -> LiveStrategyService:
    return LiveStrategyService(
        backtests,
        lambda: status.current(clock()).is_session_schedule_enforced,
        market_clock,
        clock,
    )


def get_strategy_study_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    backtests: Annotated[BacktestService, Depends(get_backtest_service)],
    clock: Annotated[Callable[[], datetime], Depends(get_clock)],
) -> StrategyStudyService:
    return StrategyStudyService(
        JobRepository(engine), StrategyStudyRepository(engine), backtests, clock
    )


def get_pairs_backtest_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    executions: Annotated[ExecutionService, Depends(get_execution_service)],
    clock: Annotated[Callable[[], datetime], Depends(get_clock)],
) -> PairsBacktestService:
    return PairsBacktestService(
        JobRepository(engine),
        PairsBacktestRepository(engine),
        CandleRepository(engine),
        executions,
        clock,
    )


def get_scenario_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    clock: Annotated[Callable[[], datetime], Depends(get_clock)],
) -> ScenarioService:
    return ScenarioService(
        ScenarioRepository(engine),
        ExecutionParametersService(engine),
        CandleRepository(engine),
        clock,
    )


def get_game_room_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    scenarios: Annotated[ScenarioService, Depends(get_scenario_service)],
    clock: Annotated[Callable[[], datetime], Depends(get_clock)],
) -> GameRoomService:
    return GameRoomService(
        GameRoomRepository(engine), scenarios, PlacementRepository(engine), clock
    )


def get_placement_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    game_room: Annotated[GameRoomService, Depends(get_game_room_service)],
    clock: Annotated[Callable[[], datetime], Depends(get_clock)],
) -> PlacementService:
    return PlacementService(PlacementRepository(engine), game_room, clock)


def get_game_room_admin_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    scenarios: Annotated[ScenarioService, Depends(get_scenario_service)],
    game_room: Annotated[GameRoomService, Depends(get_game_room_service)],
) -> GameRoomAdministration:
    return GameRoomAdministration(GameRoomRepository(engine), scenarios, game_room)


def get_scenario_admin_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> ScenarioAdminService:
    return ScenarioAdminService(ScenarioRepository(engine))


def get_risk_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    candles: Annotated[CandleService, Depends(get_candle_service)],
    market_time: Annotated[Callable[[], datetime], Depends(get_market_clock)],
) -> RiskService:
    catalogue = CatalogueRepository(engine)
    return RiskService(
        catalogue,
        RiskHistoryLoader(candles, catalogue),
        MacroRepository(engine),
        DataSourceRepository(engine),
        SimulationRepository(engine),
        market_time,
    )


def get_option_lab_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    candles: Annotated[CandleService, Depends(get_candle_service)],
    redis: Annotated[Redis, Depends(get_redis)],
) -> OptionLabService:
    catalogue = CatalogueRepository(engine)
    return OptionLabService(
        catalogue,
        RiskHistoryLoader(candles, catalogue),
        RedisLatestQuotes(redis),
        MacroRepository(engine),
        DataSourceRepository(engine),
    )


def get_hedge_lab_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    candles: Annotated[CandleService, Depends(get_candle_service)],
) -> HedgeLabService:
    catalogue = CatalogueRepository(engine)
    return HedgeLabService(catalogue, RiskHistoryLoader(candles, catalogue))


def get_performance_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    candles: Annotated[CandleService, Depends(get_candle_service)],
    market_time: Annotated[Callable[[], datetime], Depends(get_market_clock)],
) -> PerformanceService:
    catalogue = CatalogueRepository(engine)
    return PerformanceService(
        catalogue, RiskHistoryLoader(candles, catalogue), SimulationRepository(engine), market_time
    )


def get_news_repository(engine: Annotated[Engine, Depends(get_database_engine)]) -> NewsRepository:
    return NewsRepository(engine)


def get_price_move_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> PriceMoveService:
    return PriceMoveService(
        CatalogueRepository(engine), NewsRepository(engine), EconomicEventRepository(engine)
    )


def get_news_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    clock: Annotated[Callable[[], datetime], Depends(get_clock)],
) -> NewsService:
    return NewsService(
        NewsRepository(engine), CatalogueRepository(engine), DataSourceRepository(engine), clock
    )


AppSettings = Annotated[Settings, Depends(get_app_settings)]
Database = Annotated[DatabaseProbe, Depends(get_database_probe)]
Clock = Annotated[Callable[[], datetime], Depends(get_clock)]
Catalogue = Annotated[CatalogueService, Depends(get_catalogue_service)]
PublicCatalogue = Annotated[PublicCatalogueService, Depends(get_public_catalogue_service)]
MarketStatus = Annotated[MarketStatusService, Depends(get_market_status_service)]
Candles = Annotated[CandleService, Depends(get_candle_service)]
EngineSettingsManager = Annotated[EngineSettingsService, Depends(get_engine_settings_service)]
ModelParametersManager = Annotated[ModelParametersService, Depends(get_model_parameters_service)]
MarketClock = Annotated[Callable[[], datetime], Depends(get_market_clock)]
Indicators = Annotated[IndicatorService, Depends(get_indicator_service)]
Macro = Annotated[MacroService, Depends(get_macro_service)]
EconomicCalendar = Annotated[EconomicCalendarService, Depends(get_economic_calendar_service)]
PublicDemo = Annotated[PublicDemoService, Depends(get_public_demo_service)]
PlatformPulse = Annotated[PlatformPulseReader, Depends(get_platform_pulse)]
DataSources = Annotated[DataSourceRepository, Depends(get_data_source_repository)]
Fundamentals = Annotated[FundamentalsService, Depends(get_fundamentals_service)]
LatestQuotes = Annotated[RedisLatestQuotes, Depends(get_latest_quotes)]
News = Annotated[NewsService, Depends(get_news_service)]
PriceMoves = Annotated[PriceMoveService, Depends(get_price_move_service)]
NewsArticles = Annotated[NewsRepository, Depends(get_news_repository)]
RealHistories = Annotated[RealHistoryService, Depends(get_real_history_service)]
HistoryCoverage = Annotated[HistoryCoverageService, Depends(get_history_coverage_service)]
NewsFeedAdmin = Annotated[NewsFeedAdminService, Depends(get_news_feed_admin_service)]
InstrumentAdmin = Annotated[InstrumentAdminService, Depends(get_instrument_admin_service)]
DataSourceAdmin = Annotated[DataSourceAdminService, Depends(get_data_source_admin_service)]
DataRefreshes = Annotated[DataRefreshService, Depends(get_data_refresh_service)]
ExecutionParametersManager = Annotated[
    ExecutionParametersService, Depends(get_execution_parameters_service)
]
ExecutionSimulator = Annotated[ExecutionService, Depends(get_execution_service)]
OrderBooks = Annotated[OrderBookService, Depends(get_order_book_service)]
Backtests = Annotated[BacktestService, Depends(get_backtest_service)]
CurveLab = Annotated[CurveLabService, Depends(get_curve_lab_service)]
IslamicScreening = Annotated[IslamicScreeningService, Depends(get_islamic_screening_service)]
LiveStrategies = Annotated[LiveStrategyService, Depends(get_live_strategy_service)]
StrategyStudies = Annotated[StrategyStudyService, Depends(get_strategy_study_service)]
PairsBacktests = Annotated[PairsBacktestService, Depends(get_pairs_backtest_service)]
Scenarios = Annotated[ScenarioService, Depends(get_scenario_service)]
GameRoom = Annotated[GameRoomService, Depends(get_game_room_service)]
Placement = Annotated[PlacementService, Depends(get_placement_service)]
GameRoomAdmin = Annotated[GameRoomAdministration, Depends(get_game_room_admin_service)]
ScenarioAdmin = Annotated[ScenarioAdminService, Depends(get_scenario_admin_service)]


def get_market_overview_service(
    engine: Annotated[Engine, Depends(get_database_engine)],
    candles: Annotated[CandleService, Depends(get_candle_service)],
) -> MarketOverviewService:
    return MarketOverviewService(
        CatalogueRepository(engine),
        CandleRepository(engine),
        candles,
        PeriodStatisticsRepository(engine),
        OfficialCurveRepository(engine),
        SimulationRepository(engine),
        DataSourceRepository(engine),
    )


def get_market_pulse_service(
    overview: Annotated[MarketOverviewService, Depends(get_market_overview_service)],
    calendar: Annotated[EconomicCalendarService, Depends(get_economic_calendar_service)],
    clock: Annotated[Callable[[], datetime], Depends(get_clock)],
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> MarketPulseService:
    simulation = SimulationRepository(engine)
    return MarketPulseService(overview, calendar, clock, lambda: simulation.engine_settings().mode)


def get_strategy_showcases(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> StrategyShowcaseRepository:
    return StrategyShowcaseRepository(engine)


def get_country_indicators(
    engine: Annotated[Engine, Depends(get_database_engine)],
) -> CountryIndicatorRepository:
    return CountryIndicatorRepository(engine)


RiskReporter = Annotated[RiskService, Depends(get_risk_service)]
PerformanceReporter = Annotated[PerformanceService, Depends(get_performance_service)]
OptionLab = Annotated[OptionLabService, Depends(get_option_lab_service)]


def get_structured_product_service(option_lab: OptionLab) -> StructuredProductService:
    return StructuredProductService(option_lab)


StructuredProducts = Annotated[StructuredProductService, Depends(get_structured_product_service)]
HedgeLab = Annotated[HedgeLabService, Depends(get_hedge_lab_service)]
MarketOverview = Annotated[MarketOverviewService, Depends(get_market_overview_service)]
MarketPulses = Annotated[MarketPulseService, Depends(get_market_pulse_service)]
StrategyShowcases = Annotated[StrategyShowcaseRepository, Depends(get_strategy_showcases)]
CountryIndicators = Annotated[CountryIndicatorRepository, Depends(get_country_indicators)]
PublicResponses = Annotated[PublicResponseCache, Depends(get_public_responses)]
