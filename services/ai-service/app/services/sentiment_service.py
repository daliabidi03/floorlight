"""Lire le sentiment d'un actif et les thèmes en hausse (IA-SNT-01, IA-SNT-02)."""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from app.domain.sentiment import (
    AnalysedArticle,
    DailySentiment,
    RisingTheme,
    rising_themes,
    rolling_scores,
)
from app.services.sentiment_repository import SentimentRepository, SentimentRun

DAYS_SHOWN = 90
LATEST_ARTICLES = 6
RECENT_DAYS = 7
# La période de comparaison : les quatre semaines d'avant
PREVIOUS_DAYS = 28


@dataclass(frozen=True)
class InstrumentSentiment:
    symbol: str
    days: list[DailySentiment]
    rolling: list[float]
    latest: list[AnalysedArticle]
    analysed_since: date


@dataclass(frozen=True)
class MarketSentiment:
    days: list[DailySentiment]
    rolling: list[float]
    analysed_since: date


@dataclass(frozen=True)
class SentimentThemes:
    themes: list[RisingTheme]
    recent_articles: int
    previous_articles: int
    first_recent_day: date


class SentimentService:
    def __init__(self, repository: SentimentRepository, clock: Callable[[], datetime]) -> None:
        self.repository = repository
        self.clock = clock

    def of_instrument(self, symbol: str) -> InstrumentSentiment:
        since = self.clock().date() - timedelta(days=DAYS_SHOWN)
        days = self.repository.daily_of(symbol, since)
        return InstrumentSentiment(
            symbol=symbol,
            days=days,
            rolling=rolling_scores(days),
            latest=self.repository.latest_of(symbol, LATEST_ARTICLES),
            analysed_since=since,
        )

    def of_market(self) -> MarketSentiment:
        since = self.clock().date() - timedelta(days=DAYS_SHOWN)
        days = self.repository.daily_of_market(since)
        return MarketSentiment(days=days, rolling=rolling_scores(days), analysed_since=since)

    def themes(self) -> SentimentThemes:
        now = self.clock()
        cut = now - timedelta(days=RECENT_DAYS)
        recent = self.repository.between(cut, now)
        previous = self.repository.between(cut - timedelta(days=PREVIOUS_DAYS), cut)
        return SentimentThemes(
            themes=rising_themes(
                [(article.title, article.scores.score) for article in recent],
                [article.title for article in previous],
            ),
            recent_articles=len(recent),
            previous_articles=len(previous),
            first_recent_day=cut.date(),
        )

    def latest_run(self) -> tuple[SentimentRun | None, int]:
        return self.repository.latest_run(), self.repository.count()
