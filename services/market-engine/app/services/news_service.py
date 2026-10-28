"""Actualités affichées (UI-06, OBJ-03) : les plus récentes, ou celles d'un instrument.

Pour un instrument : les titres de son flux Yahoo Finance ; pour une paire de devises, aussi les
communiqués des banques centrales de ses deux devises ; pour une obligation (sans flux Yahoo),
ceux de la banque centrale de sa devise.
"""

from dataclasses import dataclass
from datetime import datetime

from app.domain.instrument import AssetClass, Instrument
from app.domain.news import NewsArticle
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSource, DataSourceRepository
from app.services.errors import InstrumentNotFoundError
from app.services.fundamentals_service import ZONE_OF_CURRENCY
from app.services.news_repository import NewsRepository


@dataclass(frozen=True, slots=True)
class NewsOverview:
    articles: list[NewsArticle]
    sources: list[DataSource]
    last_collected_at: datetime | None


class NewsService:
    def __init__(
        self, news: NewsRepository, catalogue: CatalogueRepository, sources: DataSourceRepository
    ) -> None:
        self.news = news
        self.catalogue = catalogue
        self.sources = sources

    def headlines(self, limit: int, symbol: str | None = None) -> NewsOverview:
        if symbol is None:
            articles = self.news.latest(limit)
        else:
            instrument = self.catalogue.find_instrument(symbol)
            if instrument is None:
                raise InstrumentNotFoundError(symbol)
            articles = self.news.latest(limit, symbol, _zones_of(instrument))
        cited = {article.source for article in articles}
        return NewsOverview(articles, self.sources.find_all(cited), self.news.last_collected_at())


def _zones_of(instrument: Instrument) -> list[str]:
    """Zones monétaires dont les communiqués concernent l'instrument."""
    attributes = instrument.attributes
    if instrument.asset_class is AssetClass.FOREX:
        currencies = [str(attributes["baseCurrency"]), str(attributes["quoteCurrency"])]
    elif instrument.asset_class is AssetClass.BOND:
        currencies = [str(attributes["curveCurrency"])]
    else:
        return []
    zones = (ZONE_OF_CURRENCY.get(currency) for currency in currencies)
    return [zone.value for zone in zones if zone is not None]
