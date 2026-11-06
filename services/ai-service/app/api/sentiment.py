"""Routes du sentiment des actualités (IA-SNT-01, IA-SNT-02).

La lecture demande `ai:use` ; lancer une analyse, `ai_model:manage`. L'analyse est un calcul long :
`202 Accepted` et son job (ADR-002 D8).
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Response, status

from app.api.dependencies import Clock, SentimentReader, SentimentScoring, TitleExplanations
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.jobs import JobResponse, to_job_response
from app.schemas.sentiment import (
    InstrumentSentimentResponse,
    MarketSentimentResponse,
    SentimentStatusResponse,
    SentimentThemesResponse,
    StoredTitleExplanationResponse,
    to_instrument_response,
    to_market_response,
    to_status_response,
    to_stored_explanation_response,
    to_themes_response,
)
from app.schemas.trend import SYMBOL_PATTERN
from floorlight_audit import Author
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission
from floorlight_observability import current_correlation_id

reading_router = APIRouter(
    prefix=API_PREFIX,
    tags=["Sentiment"],
    dependencies=[Depends(require_permission("ai:use"))],
    responses=PERMISSION_RESPONSES,
)
analysis_router = APIRouter(
    prefix=API_PREFIX,
    tags=["Modèles IA"],
    dependencies=[Depends(require_permission("ai_model:manage"))],
    responses=PERMISSION_RESPONSES,
)


@reading_router.get(
    "/sentiment/instruments/{symbol}",
    operation_id="getInstrumentSentiment",
    summary="Le sentiment des actualités d'un instrument, jour par jour, et ses derniers titres",
    response_model=InstrumentSentimentResponse,
    responses=VALIDATION_RESPONSES,
)
def get_instrument_sentiment(
    symbol: Annotated[str, Path(pattern=SYMBOL_PATTERN, description="Symbole, ex. KO")],
    sentiment: SentimentReader,
) -> InstrumentSentimentResponse:
    return to_instrument_response(sentiment.of_instrument(symbol))


@reading_router.post(
    "/sentiment/articles/{articleId}/explanations",
    operation_id="startTitleExplanation",
    summary="Demander pourquoi un titre a ce score : un calcul long, suivi par son job",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses=NOT_FOUND_RESPONSES,
)
def start_title_explanation(
    article_id: Annotated[int, Path(alias="articleId", ge=1)],
    user: CurrentUser,
    explanations: TitleExplanations,
    response: Response,
) -> JobResponse:
    job = explanations.enqueue(user, article_id)
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@reading_router.get(
    "/sentiment/articles/{articleId}/explanation",
    operation_id="getTitleExplanation",
    summary="Le poids de chaque mot d'un titre dans son score, s'il a déjà été demandé",
    response_model=StoredTitleExplanationResponse,
    responses=NOT_FOUND_RESPONSES,
)
def get_title_explanation(
    article_id: Annotated[int, Path(alias="articleId", ge=1)],
    explanations: TitleExplanations,
) -> StoredTitleExplanationResponse:
    return to_stored_explanation_response(explanations.explained(article_id))


@reading_router.get(
    "/sentiment/market",
    operation_id="getMarketSentiment",
    summary="Le sentiment de tous les titres analysés, jour par jour",
    response_model=MarketSentimentResponse,
)
def get_market_sentiment(sentiment: SentimentReader) -> MarketSentimentResponse:
    return to_market_response(sentiment.of_market())


@reading_router.get(
    "/sentiment/themes",
    operation_id="getSentimentThemes",
    summary="Les thèmes en hausse dans les titres de la semaine",
    response_model=SentimentThemesResponse,
)
def get_sentiment_themes(sentiment: SentimentReader) -> SentimentThemesResponse:
    return to_themes_response(sentiment.themes())


@analysis_router.get(
    "/sentiment/status",
    operation_id="getSentimentStatus",
    summary="La dernière analyse, ses mesures par langue et le nombre de titres analysés",
    response_model=SentimentStatusResponse,
)
def get_sentiment_status(sentiment: SentimentReader) -> SentimentStatusResponse:
    run, analysed = sentiment.latest_run()
    return to_status_response(run, analysed)


@analysis_router.post(
    "/sentiment/analyses",
    operation_id="startSentimentAnalysis",
    summary="Analyser les nouveaux titres d'actualité (calcul long : suivi par son job)",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
)
def start_sentiment_analysis(
    user: CurrentUser, scoring: SentimentScoring, clock: Clock, response: Response
) -> JobResponse:
    job = scoring.enqueue(Author(user, current_correlation_id(), clock()))
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)
