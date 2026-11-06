"""Contrats du sentiment des actualités (IA-SNT-01, IA-SNT-02)."""

from datetime import date, datetime
from typing import Any, Literal

from pydantic import Field

from app.domain.sentiment import AnalysedArticle, DailySentiment, RisingTheme
from app.domain.title_explanation import EXPLANATION_METHOD, WordEffect, title_sentence
from app.schemas.trend import DISCLAIMER, CamelModel
from app.services.sentiment_repository import SentimentRun
from app.services.sentiment_service import InstrumentSentiment, MarketSentiment, SentimentThemes

SentimentLabel = Literal["positive", "neutral", "negative"]
METHOD = (
    "FinBERT pour les titres en anglais ; en français, un classifieur appris sur Financial "
    "PhraseBank traduit automatiquement. Seuls les titres sont analysés, jamais l'article"
)
MODEL_CREDIT = (
    "FinBERT (ProsusAI, CC BY-NC-SA 4.0, usage non commercial) ; Financial PhraseBank v1.0 "
    "(Malo et al., 2013, CC BY-NC-SA 3.0, usage non commercial), traduit de l'anglais vers le "
    "français par traduction automatique"
)


class SentimentDayResponse(CamelModel):
    day: date
    score: float = Field(ge=-1, le=1, description="Moyenne des titres du jour, de -1 à +1")
    rolling_score: float = Field(
        ge=-1, le=1, description="Moyenne des 7 derniers jours, pondérée par le nombre de titres"
    )
    articles: int
    positive: int
    neutral: int
    negative: int


class AnalysedArticleResponse(CamelModel):
    article_id: int
    title: str
    link: str
    publisher: str
    published_at: datetime
    language: str
    label: SentimentLabel
    score: float = Field(ge=-1, le=1)


class WordEffectResponse(CamelModel):
    position: int = Field(description="Place du mot dans le titre, à partir de 0")
    word: str
    contribution: float = Field(description="Ce que le mot ajoute au score (SHAP)")


class WordCheckResponse(CamelModel):
    position: int
    weight: float = Field(description="Poids signé donné par LIME")


class WordImportanceResponse(CamelModel):
    word: str
    importance: float = Field(description="Poids moyen du mot sur les titres déjà expliqués")


class TitleExplanationResponse(CamelModel):
    article_id: int
    title: str
    base_score: float = Field(description="Le score du modèle sans aucun mot")
    score: float
    sentence: str = Field(description="L'explication en français simple")
    words: list[WordEffectResponse]
    lime_weights: list[WordCheckResponse]
    important_words: list[WordImportanceResponse]
    method: str = EXPLANATION_METHOD


class StoredTitleExplanationResponse(CamelModel):
    explanation: TitleExplanationResponse | None = Field(
        description="Rien tant que personne n'a demandé l'explication de ce titre"
    )


class InstrumentSentimentResponse(CamelModel):
    symbol: str
    days: list[SentimentDayResponse]
    latest: list[AnalysedArticleResponse]
    analysed_since: date
    method: str
    credit: str
    disclaimer: str


class MarketSentimentResponse(CamelModel):
    days: list[SentimentDayResponse]
    analysed_since: date
    method: str
    credit: str
    disclaimer: str


class RisingThemeResponse(CamelModel):
    word: str
    recent_articles: int
    previous_articles: int
    lift: float = Field(description="Fréquence récente rapportée à celle des 4 semaines d'avant")
    mean_score: float = Field(description="Sentiment moyen des titres récents qui en parlent")


class SentimentThemesResponse(CamelModel):
    themes: list[RisingThemeResponse]
    recent_articles: int
    previous_articles: int
    first_recent_day: date
    method: str


class LanguageScoresResponse(CamelModel):
    language: str
    model: str
    accuracy: float
    macro_f1: float
    baseline_accuracy: float
    sentences: int
    note: str


class SentimentRunResponse(CamelModel):
    id: str
    articles: int
    scores: list[LanguageScoresResponse]
    seed: int
    mlflow_run_id: str
    finished_at: datetime


class SentimentStatusResponse(CamelModel):
    latest_run: SentimentRunResponse | None
    analysed_articles: int
    credit: str


def _article(article: AnalysedArticle) -> AnalysedArticleResponse:
    return AnalysedArticleResponse(
        article_id=article.article_id,
        title=article.title,
        link=article.link,
        publisher=article.publisher,
        published_at=article.published_at,
        language=article.language,
        label=article.scores.label,
        score=max(-1.0, min(1.0, article.scores.score)),
    )


def to_stored_explanation_response(
    content: dict[str, Any] | None,
) -> StoredTitleExplanationResponse:
    if content is None:
        return StoredTitleExplanationResponse(explanation=None)
    return StoredTitleExplanationResponse(explanation=_title_explanation(content))


def _title_explanation(content: dict[str, Any]) -> TitleExplanationResponse:
    words = [WordEffect(**item) for item in content["words"]]
    return TitleExplanationResponse(
        article_id=content["article_id"],
        title=content["title"],
        base_score=content["base_score"],
        score=content["score"],
        sentence=title_sentence(words),
        words=[
            WordEffectResponse(
                position=item.position, word=item.word, contribution=item.contribution
            )
            for item in words
        ],
        lime_weights=[
            WordCheckResponse(position=int(position), weight=weight)
            for position, weight in content["lime_weights"].items()
        ],
        important_words=[
            WordImportanceResponse(word=word, importance=importance)
            for word, importance in content["important_words"]
        ],
    )


def _days(days: list[DailySentiment], rolling: list[float]) -> list[SentimentDayResponse]:
    return [
        SentimentDayResponse(
            day=day.day,
            score=day.score,
            rolling_score=rolling_score,
            articles=day.articles,
            positive=day.positive,
            neutral=day.neutral,
            negative=day.negative,
        )
        for day, rolling_score in zip(days, rolling, strict=True)
    ]


def to_instrument_response(sentiment: InstrumentSentiment) -> InstrumentSentimentResponse:
    return InstrumentSentimentResponse(
        symbol=sentiment.symbol,
        days=_days(sentiment.days, sentiment.rolling),
        latest=[_article(article) for article in sentiment.latest],
        analysed_since=sentiment.analysed_since,
        method=METHOD,
        credit=MODEL_CREDIT,
        disclaimer=DISCLAIMER,
    )


def to_market_response(sentiment: MarketSentiment) -> MarketSentimentResponse:
    return MarketSentimentResponse(
        days=_days(sentiment.days, sentiment.rolling),
        analysed_since=sentiment.analysed_since,
        method=METHOD,
        credit=MODEL_CREDIT,
        disclaimer=DISCLAIMER,
    )


def _theme(theme: RisingTheme) -> RisingThemeResponse:
    return RisingThemeResponse(
        word=theme.word,
        recent_articles=theme.recent_articles,
        previous_articles=theme.previous_articles,
        lift=theme.lift,
        mean_score=theme.mean_score,
    )


def to_themes_response(themes: SentimentThemes) -> SentimentThemesResponse:
    return SentimentThemesResponse(
        themes=[_theme(theme) for theme in themes.themes],
        recent_articles=themes.recent_articles,
        previous_articles=themes.previous_articles,
        first_recent_day=themes.first_recent_day,
        method="Mots des titres de 7 jours, comparés aux 4 semaines d'avant",
    )


def to_status_response(run: SentimentRun | None, analysed: int) -> SentimentStatusResponse:
    return SentimentStatusResponse(
        latest_run=(
            None
            if run is None
            else SentimentRunResponse(
                id=str(run.id),
                articles=run.articles,
                scores=[
                    LanguageScoresResponse(
                        language=item.language,
                        model=item.model,
                        accuracy=item.accuracy,
                        macro_f1=item.macro_f1,
                        baseline_accuracy=item.baseline_accuracy,
                        sentences=item.sentences,
                        note=item.note,
                    )
                    for item in run.scores
                ],
                seed=run.seed,
                mlflow_run_id=run.mlflow_run_id,
                finished_at=run.finished_at,
            )
        ),
        analysed_articles=analysed,
        credit=MODEL_CREDIT,
    )
