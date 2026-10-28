"""Schéma de `GET /news` : titres, liens et dates, jamais le texte des articles."""

from datetime import datetime

from pydantic import Field

from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.services.news_service import NewsOverview


class NewsArticleResponse(CamelModel):
    title: str = Field(description="Titre, dans la langue de l'éditeur")
    link: str = Field(description="Article d'origine, chez l'éditeur (http ou https seulement)")
    published_at: datetime
    publisher: str = Field(examples=["Banque centrale européenne"])
    source: str = Field(description="Code de la source (voir `sources`)", examples=["ECB_RSS"])
    language: str = Field(description="Langue du titre (ISO 639-1)", examples=["en"])
    symbols: list[str] = Field(description="Instruments concernés", examples=[["KO"]])
    zones: list[str] = Field(description="Zones monétaires concernées", examples=[["EA"]])


class NewsResponse(CamelModel):
    articles: list[NewsArticleResponse] = Field(description="Du plus récent au plus ancien")
    sources: list[DataSourceResponse]
    last_collected_at: datetime | None = Field(
        description="Dernière lecture réussie d'un flux (collecte toutes les 15 minutes)"
    )


def to_news_response(overview: NewsOverview) -> NewsResponse:
    return NewsResponse(
        articles=[
            NewsArticleResponse(
                title=article.title,
                link=article.link,
                published_at=article.published_at,
                publisher=article.publisher,
                source=article.source,
                language=article.language,
                symbols=list(article.symbols),
                zones=list(article.zones),
            )
            for article in overview.articles
        ],
        sources=[to_source_response(source) for source in overview.sources],
        last_collected_at=overview.last_collected_at,
    )
