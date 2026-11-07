"""Vitrine des stratégies et économie de la page d'accueil (ADR-022 D6, D7) sur une vraie base :
backtests de la bibliothèque sur cinq ans, inflation des pays relevée chez la Banque mondiale
(réponses simulées), calendrier et chiffres macroéconomiques d'un visiteur."""

import json
import math
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

import httpx2
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domain.backtest.library import TEMPLATES
from app.domain.candles import Candle
from app.domain.market_overview import SPARKLINE_POINTS
from app.domain.synthetic_history import business_days_before
from app.services.backtest_repository import BacktestRepository
from app.services.backtest_service import BacktestService
from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.execution_parameters_service import ExecutionParametersService
from app.services.execution_service import ExecutionService
from app.services.history_service import ensure_history
from app.services.simulation_repository import SimulationRepository
from app.services.strategy_showcase import StrategyShowcaseRefresh, StrategyShowcaseRepository
from app.services.strategy_study_repository import StrategyStudyRepository
from app.services.world_inflation_service import (
    COUNTRIES_URL,
    INFLATION_URL,
    CountryIndicatorRepository,
    WorldInflationCollector,
)
from floorlight_jobs import JobRepository
from tests.integration.conftest import FIXED_NOW

AuthorizationHeader = Callable[..., dict[str, str]]


def showcase_refresh(engine: Engine) -> StrategyShowcaseRefresh:
    return StrategyShowcaseRefresh(
        BacktestService(
            JobRepository(engine),
            BacktestRepository(engine),
            CandleRepository(engine),
            ExecutionService(
                CatalogueRepository(engine),
                SimulationRepository(engine),
                ExecutionParametersService(engine),
            ),
            StrategyStudyRepository(engine),
            lambda: FIXED_NOW,
        ),
        CandleRepository(engine),
        StrategyShowcaseRepository(engine),
        lambda: FIXED_NOW,
    )


TODAY = date(2026, 10, 27)
# Six ans de séances : la vitrine en prend cinq
SESSIONS = 6 * 252


def wavy_history(level: float) -> list[Candle]:
    """Des vagues de cours, pour que les stratégies entrent et sortent."""
    days = business_days_before(TODAY, SESSIONS)
    closes = [
        Decimal(str(round(level * (1 + 0.1 * math.sin(index / 20)), 2)))
        for index in range(SESSIONS)
    ]
    return [
        Candle(datetime(d.year, d.month, d.day, tzinfo=UTC), c, c, c, c, 1_000)
        for d, c in zip(days, closes, strict=True)
    ]


@pytest.fixture(scope="module")
def showcase_history(database_engine: Engine) -> Iterator[None]:
    """Un historique choisi pour les deux instruments de la vitrine, puis le synthétique remis."""
    repository = CandleRepository(database_engine)
    repository.replace_history("UST-2035", wavy_history(95.0), "SYNTHETIC")
    repository.replace_history("KO", wavy_history(60.0), "SYNTHETIC")
    yield
    for symbol in ("UST-2035", "KO"):
        repository.replace_history(symbol, [], "SYNTHETIC")
    ensure_history(database_engine, TODAY)


@pytest.fixture
def no_showcase(database_engine: Engine, showcase_history: None) -> Iterator[None]:
    with database_engine.begin() as connection:
        connection.execute(text("DELETE FROM strategy_showcases"))
    yield
    with database_engine.begin() as connection:
        connection.execute(text("DELETE FROM strategy_showcases"))


class TestStrategyShowcase:
    def test_the_showcase_says_it_is_not_ready_before_its_first_computation(
        self, api: TestClient, no_showcase: None
    ) -> None:
        response = api.get("/api/v1/market/public/overview/strategies")

        assert response.status_code == 404
        assert response.json()["code"] == "SHOWCASE_NOT_READY"

    def test_every_library_strategy_is_tested_on_five_years_for_each_audience(
        self,
        api: TestClient,
        authorization: AuthorizationHeader,
        database_engine: Engine,
        no_showcase: None,
    ) -> None:
        assert showcase_refresh(database_engine).refresh() == 2

        public = api.get("/api/v1/market/public/overview/strategies").json()
        signed_in = api.get("/api/v1/market/overview/strategies", headers=authorization()).json()

        # Un visiteur : une obligation calculée sur les courbes officielles ; un inscrit : KO
        assert public["symbol"] == "UST-2035"
        assert signed_in["symbol"] == "KO"
        assert [item["templateId"] for item in public["strategies"]] == [
            template.id for template in TEMPLATES
        ]
        first = public["strategies"][0]
        assert 2 <= len(first["points"]) <= SPARKLINE_POINTS
        # Base 100 (F-STR-04) : la courbe part du capital de départ
        assert first["points"][0]["value"] == pytest.approx(100.0, abs=0.5)
        assert first["points"][-1]["value"] == pytest.approx(
            100.0 * (1 + first["totalReturn"]), rel=1e-6
        )
        last_day = datetime.fromisoformat(public["lastDay"]).date()
        first_day = datetime.fromisoformat(public["firstDay"]).date()
        assert (last_day - first_day).days >= 4 * 365
        assert public["isSynthetic"] is True
        assert public["sources"][0]["code"] == "SYNTHETIC"


def inflation_row(code: str, name: str, year: str, value: float) -> dict[str, Any]:
    return {"countryiso3code": code, "country": {"value": name}, "date": year, "value": value}


def bank_answer(request: httpx2.Request) -> httpx2.Response:
    if str(request.url) == COUNTRIES_URL:
        return httpx2.Response(
            200,
            text=json.dumps(
                [
                    {"page": 1},
                    [
                        {"id": "TUN", "region": {"id": "MEA"}},
                        {"id": "FRA", "region": {"id": "ECS"}},
                        {"id": "WLD", "region": {"id": "NA"}},
                    ],
                ]
            ),
        )
    if str(request.url) == INFLATION_URL:
        rows: list[dict[str, Any]] = [
            inflation_row("TUN", "Tunisia", "2025", 6.1),
            inflation_row("FRA", "France", "2024", 2.0),
            inflation_row("WLD", "World", "2025", 4.4),
        ]
        return httpx2.Response(200, text=json.dumps([{"page": 1}, rows]))
    return httpx2.Response(404)


class TestWorldInflation:
    def test_the_inflation_of_each_country_is_collected_then_given_with_its_map_code(
        self, api: TestClient, database_engine: Engine
    ) -> None:
        client = httpx2.Client(transport=httpx2.MockTransport(bank_answer))
        collector = WorldInflationCollector(
            client, CountryIndicatorRepository(database_engine), lambda: FIXED_NOW
        )

        assert collector.collect() == 2
        body = api.get("/api/v1/market/public/world-inflation").json()

        countries = {item["countryCode"]: item for item in body["countries"]}
        assert set(countries) == {"FRA", "TUN"}
        assert countries["TUN"] == {
            "countryCode": "TUN",
            "numericCode": "788",
            "countryName": "Tunisie",
            "year": 2025,
            "percent": 6.1,
        }
        assert countries["FRA"]["numericCode"] == "250"
        assert body["latestYear"] == 2025
        assert body["source"]["code"] == "WORLD_BANK_WDI"
        assert datetime.fromisoformat(body["retrievedAt"]) == FIXED_NOW

    def test_a_failing_bank_replaces_nothing(self, database_engine: Engine) -> None:
        down = httpx2.Client(transport=httpx2.MockTransport(lambda _: httpx2.Response(503)))
        repository = CountryIndicatorRepository(database_engine)
        before = repository.inflation()

        assert WorldInflationCollector(down, repository, lambda: datetime.now(UTC)).collect() == 0
        assert repository.inflation() == before


class TestPublicEconomy:
    def test_a_visitor_never_receives_a_figure_of_the_central_bank_of_tunisia(
        self, api: TestClient, authorization: AuthorizationHeader
    ) -> None:
        public = api.get("/api/v1/market/public/macro-indicators").json()
        signed_in = api.get("/api/v1/market/macro-indicators", headers=authorization()).json()

        assert "BCT_INDICATORS" in {item["source"] for item in signed_in["indicators"]}
        assert not any(item["source"].startswith("BCT") for item in public["indicators"])
        assert not any(source["code"].startswith("BCT") for source in public["sources"])
        assert len(public["indicators"]) == len(signed_in["indicators"]) - 1

    def test_the_public_calendar_covers_two_weeks_at_most(self, api: TestClient) -> None:
        path = "/api/v1/market/public/economic-calendar"
        assert api.get(path, params={"days": 14}).status_code == 200
        assert api.get(path, params={"days": 15}).status_code == 400
