"""Les titres d'actualité lus par ai-service pour en mesurer le sentiment (IA-SNT-01)."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.api.dependencies import NewsArticles
from app.schemas.news_analysis import ArticleForAnalysisResponse, to_article_response

router = APIRouter(tags=["Interne"])

MAX_ARTICLES = 500
DEFAULT_ARTICLES = 200


@router.get(
    "/news/articles",
    operation_id="readNewsArticlesForAnalysis",
    summary="Les titres d'actualité suivants, du plus ancien au plus récent",
    response_model=list[ArticleForAnalysisResponse],
)
def read_news_articles(
    articles: NewsArticles,
    after_id: Annotated[int, Query(alias="afterId", ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=MAX_ARTICLES)] = DEFAULT_ARTICLES,
) -> list[ArticleForAnalysisResponse]:
    return [to_article_response(article) for article in articles.articles_after(after_id, limit)]
