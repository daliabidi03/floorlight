"""Rapprocher une séance inhabituelle des actualités et du calendrier (EXT-10, ADR-040 D1)."""

from dataclasses import dataclass
from datetime import UTC, date, datetime, time

from app.domain.instrument import Instrument
from app.domain.news import NEWS_ZONE_OF_CURRENCY, NewsArticle
from app.domain.price_move import NO_CAUSE_WARNING, context_sentence, window_of
from app.services.catalogue_repository import CatalogueRepository
from app.services.economic_calendar_sources import EconomicEvent
from app.services.economic_event_repository import EconomicEventRepository
from app.services.errors import InstrumentNotFoundError
from app.services.news_repository import NewsFilters, NewsRepository
from app.services.news_service import zones_of

MAX_ARTICLES = 12


@dataclass(frozen=True)
class PriceMoveContext:
    symbol: str
    day: date
    first_day: date
    last_day: date
    articles: list[NewsArticle]
    events: list[EconomicEvent]
    sentence: str
    warning: str


def _move_zones(instrument: Instrument) -> tuple[str, ...]:
    """La monnaie d'une action compte aussi : une décision de la Fed touche Coca-Cola."""
    zones = list(zones_of(instrument))
    own = NEWS_ZONE_OF_CURRENCY.get(instrument.currency)
    if own is not None and own.value not in zones:
        zones.append(own.value)
    return tuple(zones)


class PriceMoveService:
    def __init__(
        self,
        catalogue: CatalogueRepository,
        news: NewsRepository,
        events: EconomicEventRepository,
    ) -> None:
        self.catalogue = catalogue
        self.news = news
        self.events = events

    def context(self, symbol: str, day: date) -> PriceMoveContext:
        instrument = self.catalogue.find_instrument(symbol)
        if instrument is None:
            raise InstrumentNotFoundError(symbol)
        first_day, last_day = window_of(day)
        zones = _move_zones(instrument)
        articles = self.news.latest(
            MAX_ARTICLES,
            NewsFilters(
                symbols=(symbol,),
                zones=zones,
                published_after=datetime.combine(first_day, time.min, UTC),
                published_before=datetime.combine(last_day, time.max, UTC),
            ),
        )
        events = [
            event for event in self.events.between(first_day, last_day) if event.zone.value in zones
        ]
        return PriceMoveContext(
            symbol=symbol,
            day=day,
            first_day=first_day,
            last_day=last_day,
            articles=articles,
            events=events,
            sentence=context_sentence(
                len(articles), len(events), self.news.oldest_published_at(), day
            ),
            warning=NO_CAUSE_WARNING,
        )
