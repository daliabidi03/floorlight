"""Dépendances FastAPI partagées par les routes : elles lisent ce que `create_app` a préparé."""

from collections.abc import Callable
from datetime import datetime
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import Engine

from app.core.config import Settings
from app.core.database import DatabaseProbe
from app.domain.portfolio_recommendation import HoldingsSource
from app.domain.training_data import NewsTitleSource, TrainingDataSource
from app.ml.model_store import ModelStore
from app.services.ai_data_service import AiDataService, HistoryCoverageSource
from app.services.asset_analysis_service import AssetAnalysisService
from app.services.asset_score_admin_service import AssetScoreAdminService
from app.services.asset_score_repository import AssetScoreRepository
from app.services.asset_score_service import AssetScoreService
from app.services.asset_score_training_service import AssetScoreTrainingService
from app.services.dataset_settings_repository import DatasetSettingsRepository
from app.services.job_service import JobService
from app.services.market_signal_service import MarketSignalService
from app.services.portfolio_recommendation_repository import PortfolioRecommendationRepository
from app.services.portfolio_recommendation_service import PortfolioRecommendationService
from app.services.prediction_analysis_repository import PredictionAnalysisRepository
from app.services.prediction_analysis_service import PredictionAnalysisService
from app.services.scenario_duel_repository import ScenarioDuelRepository
from app.services.scenario_duel_service import DuelContextSource, ScenarioDuelService
from app.services.sentiment_repository import SentimentRepository
from app.services.sentiment_scoring_service import SentimentScoringService
from app.services.sentiment_service import SentimentService
from app.services.title_explanation_repository import TitleExplanationRepository
from app.services.title_explanation_service import TitleExplanationService
from app.services.trading_agent_repository import TradingAgentRepository
from app.services.trading_agent_service import TradingAgentService
from app.services.trend_model_admin_service import TrendModelAdminService
from app.services.trend_model_repository import TrendModelRepository
from app.services.trend_prediction_service import TrendPredictionService
from app.services.trend_training_service import TrendTrainingService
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


def get_clock(request: Request) -> Callable[[], datetime]:
    """Horloge du service (UTC) ; remplacée par une horloge fixe dans les tests."""
    clock: Callable[[], datetime] = request.app.state.clock
    return clock


def get_market_history(request: Request) -> TrainingDataSource:
    history: TrainingDataSource = request.app.state.market_history
    return history


def get_news_titles(request: Request) -> NewsTitleSource:
    titles: NewsTitleSource = request.app.state.news_titles
    return titles


def get_portfolio_holdings(request: Request) -> HoldingsSource:
    holdings: HoldingsSource = request.app.state.portfolio_holdings
    return holdings


def get_model_store(request: Request) -> ModelStore:
    store: ModelStore = request.app.state.model_store
    return store


def get_trend_predictions(request: Request) -> TrendPredictionService:
    """Un seul service par processus : il garde les modèles chargés et les prédictions du jour."""
    predictions: TrendPredictionService = request.app.state.trend_predictions
    return predictions


def get_market_signals(request: Request) -> MarketSignalService:
    """Un seul service par processus : il garde les signaux calculés 10 minutes."""
    signals: MarketSignalService = request.app.state.market_signals
    return signals


def get_asset_scores(request: Request) -> AssetScoreService:
    """Un seul service par processus : il garde le modèle chargé et les notes 10 minutes."""
    scores: AssetScoreService = request.app.state.asset_scores
    return scores


EngineDependency = Annotated[Engine, Depends(get_database_engine)]
ClockDependency = Annotated[Callable[[], datetime], Depends(get_clock)]


def get_trend_training(
    engine: EngineDependency,
    clock: ClockDependency,
    history: Annotated[TrainingDataSource, Depends(get_market_history)],
    store: Annotated[ModelStore, Depends(get_model_store)],
) -> TrendTrainingService:
    return TrendTrainingService(
        engine,
        JobRepository(engine),
        history,
        store,
        TrendModelRepository(engine),
        SentimentRepository(engine),
        clock,
    )


def get_asset_score_training(
    engine: EngineDependency,
    clock: ClockDependency,
    history: Annotated[TrainingDataSource, Depends(get_market_history)],
    store: Annotated[ModelStore, Depends(get_model_store)],
) -> AssetScoreTrainingService:
    return AssetScoreTrainingService(
        engine, JobRepository(engine), history, store, AssetScoreRepository(engine), clock
    )


def get_asset_score_admin(engine: EngineDependency) -> AssetScoreAdminService:
    return AssetScoreAdminService(engine, AssetScoreRepository(engine))


def get_trend_model_admin(engine: EngineDependency) -> TrendModelAdminService:
    return TrendModelAdminService(engine, TrendModelRepository(engine))


def get_prediction_analyses(
    engine: EngineDependency, clock: ClockDependency
) -> PredictionAnalysisService:
    return PredictionAnalysisService(PredictionAnalysisRepository(engine), clock)


def get_asset_analyses(engine: EngineDependency, clock: ClockDependency) -> AssetAnalysisService:
    return AssetAnalysisService(engine, clock)


def get_sentiment_reader(engine: EngineDependency, clock: ClockDependency) -> SentimentService:
    return SentimentService(SentimentRepository(engine), clock)


def get_sentiment_scoring(
    engine: EngineDependency,
    clock: ClockDependency,
    titles: Annotated[NewsTitleSource, Depends(get_news_titles)],
    store: Annotated[ModelStore, Depends(get_model_store)],
) -> SentimentScoringService:
    return SentimentScoringService(
        engine, JobRepository(engine), titles, store, SentimentRepository(engine), clock
    )


def get_title_explanations(
    engine: EngineDependency, clock: ClockDependency
) -> TitleExplanationService:
    return TitleExplanationService(
        JobRepository(engine),
        SentimentRepository(engine),
        TitleExplanationRepository(engine),
        clock,
    )


def get_portfolio_recommendations(
    engine: EngineDependency,
    clock: ClockDependency,
    holdings: Annotated[HoldingsSource, Depends(get_portfolio_holdings)],
    history: Annotated[TrainingDataSource, Depends(get_market_history)],
    scores: Annotated[AssetScoreService, Depends(get_asset_scores)],
    store: Annotated[ModelStore, Depends(get_model_store)],
) -> PortfolioRecommendationService:
    return PortfolioRecommendationService(
        JobRepository(engine),
        holdings,
        history,
        scores,
        store,
        PortfolioRecommendationRepository(engine),
        clock,
    )


def get_job_service(engine: EngineDependency, clock: ClockDependency) -> JobService:
    return JobService(JobRepository(engine), clock)


AppSettings = Annotated[Settings, Depends(get_app_settings)]
Database = Annotated[DatabaseProbe, Depends(get_database_probe)]
Clock = ClockDependency
TrendPredictions = Annotated[TrendPredictionService, Depends(get_trend_predictions)]
MarketSignalsAnalysis = Annotated[MarketSignalService, Depends(get_market_signals)]
AssetScores = Annotated[AssetScoreService, Depends(get_asset_scores)]
AssetAnalyses = Annotated[AssetAnalysisService, Depends(get_asset_analyses)]
SentimentReader = Annotated[SentimentService, Depends(get_sentiment_reader)]
TitleExplanations = Annotated[TitleExplanationService, Depends(get_title_explanations)]
SentimentScoring = Annotated[SentimentScoringService, Depends(get_sentiment_scoring)]
AssetScoreTraining = Annotated[AssetScoreTrainingService, Depends(get_asset_score_training)]
AssetScoreAdmin = Annotated[AssetScoreAdminService, Depends(get_asset_score_admin)]
TrendTraining = Annotated[TrendTrainingService, Depends(get_trend_training)]
TrendModelAdmin = Annotated[TrendModelAdminService, Depends(get_trend_model_admin)]
PredictionAnalyses = Annotated[PredictionAnalysisService, Depends(get_prediction_analyses)]
Jobs = Annotated[JobService, Depends(get_job_service)]


def get_ai_data(
    engine: EngineDependency,
    history: Annotated[TrainingDataSource, Depends(get_market_history)],
) -> AiDataService:
    if not isinstance(history, HistoryCoverageSource):
        raise TypeError("La source d'historique ne dit pas ce qu'elle couvre")
    return AiDataService(
        engine, history, SentimentRepository(engine), DatasetSettingsRepository(engine)
    )


AiData = Annotated[AiDataService, Depends(get_ai_data)]


def get_trading_agent(
    engine: EngineDependency,
    clock: ClockDependency,
    history: Annotated[TrainingDataSource, Depends(get_market_history)],
    store: Annotated[ModelStore, Depends(get_model_store)],
) -> TradingAgentService:
    return TradingAgentService(
        JobRepository(engine),
        history,
        SentimentRepository(engine),
        store,
        TradingAgentRepository(engine),
        clock,
    )


def get_scenario_duels(
    request: Request,
    engine: EngineDependency,
    clock: ClockDependency,
    history: Annotated[TrainingDataSource, Depends(get_market_history)],
    store: Annotated[ModelStore, Depends(get_model_store)],
) -> ScenarioDuelService:
    contexts: DuelContextSource = request.app.state.market_history
    return ScenarioDuelService(
        JobRepository(engine),
        history,
        contexts,
        SentimentRepository(engine),
        store,
        ScenarioDuelRepository(engine),
        clock,
    )


TradingAgent = Annotated[TradingAgentService, Depends(get_trading_agent)]
ScenarioDuels = Annotated[ScenarioDuelService, Depends(get_scenario_duels)]
PortfolioRecommendations = Annotated[
    PortfolioRecommendationService, Depends(get_portfolio_recommendations)
]
