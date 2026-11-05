"""Les titres d'actualité transmis à ai-service pour en mesurer le sentiment (IA-SNT-01)."""

from datetime import datetime

from pydantic import Field

from app.schemas.catalogue import CamelModel
from app.services.news_repository import ArticleForAnalysis


class ArticleForAnalysisResponse(CamelModel):
    id: int
    title: str
    link: str
    publisher: str
    published_at: datetime
    language: str = Field(examples=["en"])
    symbols: list[str]


def to_article_response(article: ArticleForAnalysis) -> ArticleForAnalysisResponse:
    return ArticleForAnalysisResponse(
        id=article.id,
        title=article.title,
        link=article.link,
        publisher=article.publisher,
        published_at=article.published_at,
        language=article.language,
        symbols=list(article.symbols),
    )
