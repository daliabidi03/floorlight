"""Base PostgreSQL et Redis réels pour les tests d'intégration (Testcontainers, Docker requis).

Même mise en place qu'en production (infra/postgres/init) : un rôle `ai_app` propriétaire du schéma
`ai` et rien d'autre, puis les migrations Alembic appliquées par ce rôle. Le registre MLflow est un
fichier SQLite jetable ; l'historique de market-engine est remplacé par une série tirée avec une
graine fixe, marquée synthétique comme elle le serait en vrai.
"""

import os
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import numpy as np
import pytest
from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.testclient import TestClient
from redis import Redis
from sqlalchemy import Engine, create_engine, text
from testcontainers.community.postgres import PostgresContainer
from testcontainers.community.redis import RedisContainer

from app.api.dependencies import (
    get_asset_scores,
    get_market_history,
    get_market_signals,
    get_model_store,
    get_trend_predictions,
)
from app.core.config import Settings, get_settings
from app.core.redis_client import create_redis
from app.domain.ai_datasets import DatasetSource
from app.domain.training_data import (
    DailySeries,
    DataSourceInfo,
    SeriesNotFoundError,
    TrainingDataUnavailableError,
)
from app.main import create_app
from app.ml.model_store import MlflowModelStore
from app.services.asset_score_repository import AssetScoreRepository
from app.services.asset_score_service import AssetScoreService
from app.services.market_signal_service import MarketSignalService
from app.services.sentiment_repository import SentimentRepository
from app.services.trend_model_repository import TrendModelRepository
from app.services.trend_prediction_service import TrendPredictionService
from floorlight_auth import get_access_token_verifier
from floorlight_auth.testing import SAMPLE_USER_ID, TokenFactory

POSTGRES_IMAGE = "postgres:18.6-alpine"
REDIS_IMAGE = "redis:8.10.3-alpine"
REDIS_PASSWORD = "redis-test"  # noqa: S105 : instance jetable, détruite après les tests
SERVICE_ROLE_PASSWORD = "ai-test"  # noqa: S105 : base jetable, détruite après les tests
FIXED_NOW = datetime(2026, 11, 3, 14, tzinfo=UTC)
SYMBOL = "KO"
UNAVAILABLE_SYMBOL = "DOWN"
# Assez de séances pour un an d'entraînement initial et quelques blocs hors échantillon
SESSIONS = 600
SEED = 11
SYNTHETIC_SOURCE = DataSourceInfo(
    code="SYNTHETIC",
    name="Historique synthétique de Floorlight",
    url=None,
    licence="Données produites par un modèle, sans valeur de marché",
    retrieved_at=None,
)


class FakeMarketHistory:
    """Une marche aléatoire à dérive, en jours ouvrés jusqu'à la veille de FIXED_NOW."""

    def __init__(self) -> None:
        generator = np.random.default_rng(SEED)
        returns = generator.normal(0.0003, 0.011, SESSIONS)
        self.closes = [float(value) for value in 100 * np.exp(np.cumsum(returns))]
        self.volumes = [float(value) for value in generator.integers(800, 1_200, SESSIONS)]
        self.days = business_days(FIXED_NOW.date() - timedelta(days=1), SESSIONS)
        self.calls: list[tuple[str, int]] = []
        self.is_coverage_down = False

    def coverage(self) -> list[DatasetSource]:
        if self.is_coverage_down:
            raise TrainingDataUnavailableError("ConnectError")
        return [
            DatasetSource(
                name="Yahoo Finance",
                url="https://finance.yahoo.com",
                licence="Cours différés, usage pédagogique",
                retrieved_at=FIXED_NOW,
                rows=2_000,
                first_day=date(2021, 1, 4),
                last_day=date(2026, 10, 30),
            ),
            DatasetSource(
                name=SYNTHETIC_SOURCE.name,
                url=None,
                licence=SYNTHETIC_SOURCE.licence,
                retrieved_at=None,
                rows=500,
                first_day=date(2022, 1, 3),
                last_day=date(2026, 10, 30),
                is_synthetic=True,
            ),
        ]

    def daily_series(self, symbol: str, sessions: int) -> DailySeries:
        self.calls.append((symbol, sessions))
        if symbol == UNAVAILABLE_SYMBOL:
            raise TrainingDataUnavailableError("ConnectError")
        if symbol != SYMBOL:
            raise SeriesNotFoundError(symbol)
        count = min(sessions, SESSIONS)
        return DailySeries(
            symbol=SYMBOL,
            asset_class="EQUITY",
            currency="USD",
            days=self.days[-count:],
            closes=self.closes[-count:],
            volumes=self.volumes[-count:],
            sources=["SYNTHETIC"] * count,
            observed=[False] * count,
            source_infos=[SYNTHETIC_SOURCE],
        )


def business_days(last: date, count: int) -> list[str]:
    days: list[str] = []
    current = last
    while len(days) < count:
        if current.weekday() < 5:
            days.append(current.isoformat())
        current -= timedelta(days=1)
    return list(reversed(days))


@pytest.fixture(scope="session")
def database_url() -> Iterator[str]:
    with PostgresContainer(POSTGRES_IMAGE, dbname="floorlight", driver="psycopg") as postgres:
        administrator = create_engine(postgres.get_connection_url())
        with administrator.begin() as connection:
            connection.execute(text(f"CREATE ROLE ai_app LOGIN PASSWORD '{SERVICE_ROLE_PASSWORD}'"))
            connection.execute(text("CREATE SCHEMA ai AUTHORIZATION ai_app"))
            connection.execute(text("ALTER ROLE ai_app SET search_path = ai"))
            # Comme infra/postgres/init : aucun droit par défaut, donc pas de table temporaire
            connection.execute(text("REVOKE ALL ON DATABASE floorlight FROM PUBLIC"))
            connection.execute(text("GRANT CONNECT ON DATABASE floorlight TO ai_app"))
        administrator.dispose()
        host = postgres.get_container_host_ip()
        port = postgres.get_exposed_port(5432)
        url = f"postgresql+psycopg://ai_app:{SERVICE_ROLE_PASSWORD}@{host}:{port}/floorlight"
        _apply_migrations(url)
        yield url


def _apply_migrations(url: str) -> None:
    """`alembic upgrade head`, comme au démarrage du conteneur."""
    os.environ["DATABASE_URL"] = url
    get_settings.cache_clear()
    command.upgrade(Config("alembic.ini"), "head")
    get_settings.cache_clear()


@pytest.fixture(scope="session")
def database_engine(database_url: str) -> Iterator[Engine]:
    engine = create_engine(database_url)
    yield engine
    engine.dispose()


@pytest.fixture(scope="session")
def redis_address() -> Iterator[tuple[str, int]]:
    with RedisContainer(REDIS_IMAGE, password=REDIS_PASSWORD) as redis:
        yield redis.get_container_host_ip(), int(redis.get_exposed_port(6379))


@pytest.fixture
def service_settings(database_url: str, redis_address: tuple[str, int]) -> Settings:
    host, port = redis_address
    return Settings(
        DATABASE_URL=database_url,
        REDIS_HOST=host,
        REDIS_PORT=port,
        REDIS_PASSWORD=REDIS_PASSWORD,
    )


@pytest.fixture
def redis_client(service_settings: Settings) -> Iterator[Redis]:
    client = create_redis(service_settings)
    client.flushdb()
    yield client
    client.close()


@pytest.fixture(scope="session")
def model_store(tmp_path_factory: pytest.TempPathFactory) -> MlflowModelStore:
    folder: Path = tmp_path_factory.mktemp("mlflow")
    return MlflowModelStore(
        f"sqlite:///{folder / 'mlflow.db'}", artifact_location=(folder / "artifacts").as_uri()
    )


@pytest.fixture
def market_history() -> FakeMarketHistory:
    return FakeMarketHistory()


@pytest.fixture
def clean_tables(database_engine: Engine) -> None:
    with database_engine.begin() as connection:
        connection.execute(
            text(
                "TRUNCATE dataset_settings, article_sentiments, sentiment_runs, agent_runs, "
                "portfolio_recommendations, "
                "asset_analyses, asset_score_models, "
                "prediction_analyses, trend_models, jobs, audit_outbox CASCADE"
            )
        )


@pytest.fixture
def integration_app(
    service_settings: Settings,
    token_factory: TokenFactory,
    database_engine: Engine,
    market_history: FakeMarketHistory,
    model_store: MlflowModelStore,
    clean_tables: None,
) -> FastAPI:
    app = create_app(service_settings)
    app.dependency_overrides[get_access_token_verifier] = token_factory.verifier
    app.dependency_overrides[get_market_history] = lambda: market_history
    app.dependency_overrides[get_model_store] = lambda: model_store
    predictions = TrendPredictionService(
        market_history,
        model_store,
        TrendModelRepository(database_engine),
        SentimentRepository(database_engine),
        lambda: FIXED_NOW,
    )
    app.dependency_overrides[get_trend_predictions] = lambda: predictions
    signals = MarketSignalService(market_history, lambda: FIXED_NOW)
    app.dependency_overrides[get_market_signals] = lambda: signals
    asset_scores = AssetScoreService(
        market_history, model_store, AssetScoreRepository(database_engine), lambda: FIXED_NOW
    )
    app.dependency_overrides[get_asset_scores] = lambda: asset_scores
    app.state.clock = lambda: FIXED_NOW
    return app


@pytest.fixture
def api(integration_app: FastAPI) -> Iterator[TestClient]:
    with TestClient(integration_app) as client:
        yield client


@pytest.fixture
def authorization(token_factory: TokenFactory) -> Callable[..., dict[str, str]]:
    """En-tête d'un utilisateur ; par défaut un trader qui peut utiliser l'IA (`ai:use`)."""

    def header(
        *permissions: str, subject: str | None = None, role: str = "TRADER"
    ) -> dict[str, str]:
        token = token_factory.issue(
            sub=subject or str(SAMPLE_USER_ID),
            roles=[role],
            permissions=list(permissions) or ["ai:use"],
            accountType="CLIENT",
        )
        return {"Authorization": f"Bearer {token}"}

    return header
