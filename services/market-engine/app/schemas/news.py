"""Schéma de `GET /news` : titres, liens et dates, jamais le texte des articles."""

from datetime import datetime

from pydantic import Field

from app.domain.news import NewsTheme
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.services.news_service import NewsChoices, NewsOverview


class NewsArticleResponse(CamelModel):
    title: str = Field(description="Titre, dans la langue de l'éditeur")
    link: str = Field(description="Article d'origine, chez l'éditeur (http ou https seulement)")
    published_at: datetime
    publisher: str = Field(examples=["Banque centrale européenne"])
    source: str = Field(description="Code de la source (voir `sources`)", examples=["ECB_RSS"])
    attribution: str = Field(
        description="Mention exigée par l'éditeur, affichée avec le titre",
        examples=["© The Financial Times Limited 2026"],
    )
    language: str = Field(description="Langue du titre (ISO 639-1)", examples=["en"])
    theme: NewsTheme = Field(description="Thème du flux")
    symbols: list[str] = Field(description="Instruments concernés", examples=[["KO"]])
    zones: list[str] = Field(description="Zones monétaires concernées", examples=[["EA"]])


class NewsResponse(CamelModel):
    articles: list[NewsArticleResponse] = Field(description="Du plus récent au plus ancien")
    sources: list[DataSourceResponse]
    last_collected_at: datetime | None = Field(
        description="Dernière lecture réussie d'un flux (collecte toutes les 15 minutes)"
    )


class NewsSourceChoiceResponse(CamelModel):
    code: str = Field(examples=["BBC_RSS"])
    name: str = Field(examples=["BBC News (flux RSS)"])


class NewsFiltersResponse(CamelModel):
    sources: list[NewsSourceChoiceResponse] = Field(description="Sources des flux actifs")
    languages: list[str] = Field(description="Langues des flux actifs", examples=[["en", "fr"]])
    themes: list[NewsTheme] = Field(description="Thèmes possibles")


def to_news_filters_response(choices: NewsChoices) -> NewsFiltersResponse:
    return NewsFiltersResponse(
        sources=[
            NewsSourceChoiceResponse(code=source.code, name=source.name)
            for source in choices.sources
        ],
        languages=choices.languages,
        themes=list(NewsTheme),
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
                attribution=article.attribution,
                language=article.language,
                theme=article.theme,
                symbols=list(article.symbols),
                zones=list(article.zones),
            )
            for article in overview.articles
        ],
        sources=[to_source_response(source) for source in overview.sources],
        last_collected_at=overview.last_collected_at,
    )
