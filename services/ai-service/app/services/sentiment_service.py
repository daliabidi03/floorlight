"""Lire le sentiment d'un actif et les thèmes en hausse (IA-SNT-01, IA-SNT-02)."""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from app.domain.sentiment import AnalysedArticle, RisingTheme, rising_themes
from app.services.sentiment_repository import DailySentiment, SentimentRepository, SentimentRun

DAYS_SHOWN = 90
LATEST_ARTICLES = 6
RECENT_DAYS = 7
# La période de comparaison : les quatre semaines d'avant
PREVIOUS_DAYS = 28


@dataclass(frozen=True)
class InstrumentSentiment:
    symbol: str
    days: list[DailySentiment]
    latest: list[AnalysedArticle]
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
        return InstrumentSentiment(
            symbol=symbol,
            days=self.repository.daily_of(symbol, since),
            latest=self.repository.latest_of(symbol, LATEST_ARTICLES),
            analysed_since=since,
        )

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
