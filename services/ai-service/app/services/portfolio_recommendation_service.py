"""Proposer une meilleure répartition d'un portefeuille (IA-PRD-02, ADR-028 D12).

Un calcul long, fait par le worker : la composition vient de core-api, jamais du navigateur. La
parité de risque ne lit que la covariance ; Markowitz lit aussi le rendement attendu par le score
des actifs. Chacune est comparée à la répartition actuelle et à des parts égales.
"""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Any, Protocol
from uuid import UUID, uuid4

import numpy as np
import numpy.typing as npt

from app.domain.portfolio_optimisation import (
    backtest,
    backtest_scores,
    max_weight_of,
    mean_variance_weights,
    portfolio_volatility,
    risk_parity_weights,
    risk_shares,
)
from app.domain.portfolio_recommendation import (
    CURRENT,
    EQUAL_WEIGHT,
    MARKOWITZ_ML,
    RISK_PARITY,
    Allocation,
    Holding,
    HoldingsSource,
    HoldingsUnavailableError,
    PastResult,
    PortfolioNotFoundError,
    Proposal,
    ProposedLine,
    Recommendation,
    line_sentence,
)
from app.domain.training_data import (
    DailySeries,
    SeriesNotFoundError,
    TrainingDataSource,
    TrainingDataUnavailableError,
)
from app.ml.model_store import PORTFOLIO_EXPERIMENT, ModelStore, TrainingRecord
from app.ml.portfolio_models import annual_covariance, annual_return_of
from app.services.asset_score_service import AssetScore
from app.services.errors import NotFoundError, UnavailableError
from app.services.portfolio_recommendation_repository import PortfolioRecommendationRepository
from floorlight_auth import AuthenticatedUser
from floorlight_jobs import Job, JobFailedError, JobRepository, ProgressReporter

FloatArray = npt.NDArray[np.float64]

PORTFOLIO_RECOMMENDATION_KIND = "portfolio_recommendation"
MIN_LINES = 2
# Deux ans lus : un an pour la covariance, un an de séances pour le test sur le passé
COVARIANCE_SESSIONS = 252
SESSIONS_READ = 2 * COVARIANCE_SESSIONS + 1
MIN_COMMON_SESSIONS = 60
# Rééquilibrage mensuel du test sur le passé ; au moins un trimestre testé
PAST_STEP = 21
MIN_PAST_SESSIONS = 3 * PAST_STEP


class UnknownPortfolioError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("PORTFOLIO_NOT_FOUND", "Ce portefeuille n'existe pas.")


class PortfolioUnavailableError(UnavailableError):
    def __init__(self) -> None:
        super().__init__(
            "PORTFOLIO_UNAVAILABLE",
            "Le portefeuille est indisponible pour l'instant : relancez plus tard.",
        )


class ScoreReader(Protocol):
    def score_if_trained(self, symbol: str) -> AssetScore | None: ...


@dataclass(frozen=True)
class _Market:
    days: list[str]
    log_returns: FloatArray
    has_synthetic_days: bool


def _common_market(series: list[DailySeries]) -> _Market:
    """Les rendements des jours que tous les actifs ont en commun."""
    closes = [dict(zip(item.days, item.closes, strict=True)) for item in series]
    days = sorted(set.intersection(*[set(item) for item in closes]))
    prices = np.asarray([[item[day] for item in closes] for day in days], dtype=np.float64)
    return _Market(
        days=days,
        log_returns=np.diff(np.log(prices), axis=0),
        has_synthetic_days=any(item.has_synthetic_days for item in series),
    )


class PortfolioRecommendationService:
    def __init__(
        self,
        jobs: JobRepository,
        holdings: HoldingsSource,
        history: TrainingDataSource,
        scores: ScoreReader,
        store: ModelStore,
        repository: PortfolioRecommendationRepository,
        clock: Callable[[], datetime],
    ) -> None:
        self.jobs = jobs
        self.holdings = holdings
        self.history = history
        self.scores = scores
        self.store = store
        self.repository = repository
        self.clock = clock

    def enqueue(self, author: AuthenticatedUser, portfolio_id: UUID) -> Job:
        try:
            self.holdings.holdings(portfolio_id, author.user_id)
        except PortfolioNotFoundError as error:
            raise UnknownPortfolioError from error
        except HoldingsUnavailableError as error:
            raise PortfolioUnavailableError from error
        return self.jobs.enqueue(
            author.user_id,
            PORTFOLIO_RECOMMENDATION_KIND,
            {"portfolioId": str(portfolio_id)},
            self.clock(),
        )

    def of_user(self, author: AuthenticatedUser) -> list[dict[str, Any]]:
        return self.repository.list_of(author.user_id)

    def latest(self, author: AuthenticatedUser, portfolio_id: UUID) -> dict[str, Any] | None:
        return self.repository.latest(portfolio_id, author.user_id)

    def _series(self, lines: list[Holding]) -> list[DailySeries]:
        try:
            return [self.history.daily_series(line.symbol, SESSIONS_READ) for line in lines]
        except SeriesNotFoundError as error:
            raise JobFailedError(f"Pas d'historique pour {error}.") from error
        except TrainingDataUnavailableError as error:
            raise JobFailedError(
                "L'historique est indisponible pour l'instant : relancez plus tard."
            ) from error

    def _expected_returns(
        self, lines: list[Holding]
    ) -> tuple[FloatArray | None, AssetScore | None]:
        """Le rendement annuel attendu de chaque ligne, ou rien si une note manque."""
        scores: list[AssetScore] = []
        for line in lines:
            try:
                score = self.scores.score_if_trained(line.symbol)
            except UnavailableError:
                return None, None
            if score is None:
                return None, None
            scores.append(score)
        expected = [
            annual_return_of(item.expected_return, item.horizon_sessions) for item in scores
        ]
        return np.asarray(expected, dtype=np.float64), scores[0]

    def run(self, job: Job, progress: ProgressReporter) -> UUID:
        portfolio_id = UUID(str(job.parameters["portfolioId"]))
        progress.report(10, "Lecture du portefeuille")
        try:
            portfolio = self.holdings.holdings(portfolio_id, job.owner_id)
        except PortfolioNotFoundError as error:
            raise JobFailedError("Ce portefeuille n'existe plus.") from error
        except HoldingsUnavailableError as error:
            raise JobFailedError(
                "Le portefeuille est indisponible pour l'instant : relancez plus tard."
            ) from error
        lines = [line for line in portfolio.holdings if line.value > 0]
        if len(lines) < MIN_LINES:
            raise JobFailedError(
                "Il faut au moins deux lignes ouvertes pour proposer une répartition."
            )
        progress.report(25, "Lecture des historiques")
        market = _common_market(self._series(lines))
        if len(market.days) < MIN_COMMON_SESSIONS:
            raise JobFailedError(
                f"Ces lignes n'ont que {len(market.days)} séances en commun : "
                f"il en faut au moins {MIN_COMMON_SESSIONS}."
            )
        progress.report(50, "Calcul du risque et des rendements attendus")
        covariance = annual_covariance(market.log_returns[-COVARIANCE_SESSIONS:])
        expected, score = self._expected_returns(lines)
        invested = sum((line.value for line in lines), Decimal(0))
        current = np.asarray([float(line.value / invested) for line in lines], dtype=np.float64)
        equal = np.full(len(lines), 1.0 / len(lines))

        def allocation(method: str, weights: FloatArray) -> Allocation:
            return Allocation(
                method=method,
                expected_return=None if expected is None else float(expected @ weights),
                volatility=portfolio_volatility(weights, covariance),
            )

        def proposal(method: str, weights: FloatArray) -> Proposal:
            before = risk_shares(current, covariance)
            after = risk_shares(weights, covariance)
            return Proposal(
                allocation(method, weights),
                [
                    ProposedLine(
                        symbol=line.symbol,
                        current_weight=float(current[index]),
                        target_weight=float(weights[index]),
                        current_risk_share=float(before[index]),
                        target_risk_share=float(after[index]),
                        expected_return=None if expected is None else float(expected[index]),
                        sentence=line_sentence(
                            line.symbol,
                            float(current[index]),
                            float(weights[index]),
                            float(before[index]),
                        ),
                    )
                    for index, line in enumerate(lines)
                ],
            )

        proposals = [proposal(RISK_PARITY, risk_parity_weights(covariance))]
        if expected is not None:
            cap = max_weight_of(len(lines))
            proposals.append(
                proposal(MARKOWITZ_ML, mean_variance_weights(expected, covariance, cap))
            )
        progress.report(75, "Test sur les séances passées")
        past = self._past_results(market, current, equal)
        recommendation = Recommendation(
            id=uuid4(),
            portfolio_id=portfolio_id,
            reference_currency=portfolio.reference_currency,
            invested_value=invested,
            is_valuation_complete=portfolio.is_valuation_complete,
            current=allocation(CURRENT, current),
            equal_weight=allocation(EQUAL_WEIGHT, equal),
            proposals=proposals,
            past_results=past,
            past_sessions=self._past_sessions(market),
            first_day=market.days[0],
            last_day=market.days[-1],
            return_model_version=None if score is None else score.model.version,
            return_model_beats_baseline=(
                None
                if score is None
                else score.model.scores.return_error < score.model.scores.return_baseline_error
            ),
            has_synthetic_days=market.has_synthetic_days,
            computed_at=self.clock(),
        )
        progress.report(90, "Enregistrement")
        self.store.save_measures(self._record(recommendation), PORTFOLIO_EXPERIMENT)
        self.repository.insert(recommendation, job.owner_id, self.clock())
        return recommendation.id

    @staticmethod
    def _past_sessions(market: _Market) -> int:
        tested = len(market.log_returns) - COVARIANCE_SESSIONS
        return tested if tested >= MIN_PAST_SESSIONS else 0

    def _past_results(
        self, market: _Market, current: FloatArray, equal: FloatArray
    ) -> list[PastResult]:
        """Chaque méthode sur des séances qu'elle n'avait pas vues (F-AI-16).

        Markowitz en reste absent : le modèle de rendement a déjà vu ces séances.
        """
        if self._past_sessions(market) == 0:
            return []
        simple_returns = np.expm1(market.log_returns)

        def risk_parity(history: FloatArray) -> FloatArray:
            return risk_parity_weights(annual_covariance(np.log1p(history[-COVARIANCE_SESSIONS:])))

        methods: dict[str, Callable[[FloatArray], FloatArray]] = {
            CURRENT: lambda _: current,
            EQUAL_WEIGHT: lambda _: equal,
            RISK_PARITY: risk_parity,
        }
        results = []
        for method, weights_of in methods.items():
            daily = backtest(simple_returns, weights_of, COVARIANCE_SESSIONS, PAST_STEP)
            scores = backtest_scores(daily)
            results.append(
                PastResult(
                    method=method,
                    total_return=scores.total_return,
                    annual_volatility=scores.annual_volatility,
                    max_drawdown=scores.max_drawdown,
                )
            )
        return results

    @staticmethod
    def _record(recommendation: Recommendation) -> TrainingRecord:
        metrics = {
            "actuel.volatilite": recommendation.current.volatility,
            "parts_egales.volatilite": recommendation.equal_weight.volatility,
        }
        for item in recommendation.proposals:
            metrics[f"{item.allocation.method}.volatilite"] = item.allocation.volatility
        for result in recommendation.past_results:
            metrics[f"passe.{result.method}.rendement"] = result.total_return
            metrics[f"passe.{result.method}.volatilite"] = result.annual_volatility
        return TrainingRecord(
            run_name=f"Recommandation {recommendation.portfolio_id}",
            params={"lignes": str(len(recommendation.proposals[0].lines))},
            metrics=metrics,
            tags={"usage": "local, pédagogique, non commercial"},
        )
