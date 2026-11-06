"""Expliquer le score d'un titre, à la première demande (XAI-00, ADR-028 D15).

FinBERT lit des centaines de versions du titre : ce calcul long passe par le worker, et son
résultat reste. Tout expliquer d'avance demanderait plusieurs heures pour des titres jamais ouverts.
"""

from collections.abc import Callable
from datetime import datetime
from typing import Any
from uuid import UUID

from app.ml.sentiment_explanations import explain_title
from app.ml.sentiment_models import (
    FinbertClassifier,
    FrenchClassifier,
    SentimentClassifier,
    read_phrasebank,
)
from app.services.errors import NotFoundError
from app.services.sentiment_repository import SentimentRepository
from app.services.sentiment_scoring_service import DEFAULT_SEED, ENGLISH, FRENCH
from app.services.title_explanation_repository import TitleExplanationRepository
from floorlight_auth import AuthenticatedUser
from floorlight_jobs import Job, JobFailedError, JobRepository, ProgressReporter

TITLE_EXPLANATION_KIND = "title_explanation"
PROGRESS_LOADED = 20


class ArticleNotFoundError(NotFoundError):
    def __init__(self, article_id: int) -> None:
        super().__init__("ARTICLE_NOT_FOUND", f"Titre analysé inconnu : {article_id}.")


class TitleExplanationService:
    def __init__(
        self,
        jobs: JobRepository,
        articles: SentimentRepository,
        repository: TitleExplanationRepository,
        clock: Callable[[], datetime],
        english: SentimentClassifier | None = None,
        seed: int = DEFAULT_SEED,
    ) -> None:
        self.jobs = jobs
        self.articles = articles
        self.repository = repository
        self.clock = clock
        self.english = english or FinbertClassifier()
        self.seed = seed
        self._french: SentimentClassifier | None = None

    def enqueue(self, author: AuthenticatedUser, article_id: int) -> Job:
        if self.articles.find_article(article_id) is None:
            raise ArticleNotFoundError(article_id)
        return self.jobs.enqueue(
            author.user_id, TITLE_EXPLANATION_KIND, {"article_id": article_id}, self.clock()
        )

    def _classifier_of(self, language: str) -> SentimentClassifier:
        if language == ENGLISH:
            return self.english
        if language != FRENCH:
            raise JobFailedError(f"Langue sans modèle de sentiment : {language}.")
        if self._french is None:
            self._french = FrenchClassifier(read_phrasebank(), self.seed)
        return self._french

    def run(self, job: Job, progress: ProgressReporter) -> UUID:
        article_id = int(job.parameters["article_id"])
        article = self.articles.find_article(article_id)
        if article is None:
            raise JobFailedError(f"Titre analysé inconnu : {article_id}.")
        if not article.title.split():
            raise JobFailedError("Ce titre n'a aucun mot à expliquer.")
        progress.report(5, "Chargement du modèle de sentiment")
        classifier = self._classifier_of(article.language)
        progress.report(PROGRESS_LOADED, "Lecture du titre, mot par mot")
        explanation = explain_title(classifier, article.title, self.seed)
        return self.repository.save(article_id, explanation, self.clock())

    def explained(self, article_id: int) -> dict[str, Any] | None:
        """L'explication gardée ; rien tant qu'elle n'a pas été demandée, ce qui est normal."""
        article = self.articles.find_article(article_id)
        if article is None:
            raise ArticleNotFoundError(article_id)
        stored = self.repository.find(article_id)
        if stored is None:
            return None
        return {
            **stored,
            "article_id": article_id,
            "title": article.title,
            "important_words": self.repository.important_words(),
        }
