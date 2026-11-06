"""Mesurer le sentiment des nouveaux titres d'actualité (IA-SNT-01, ADR-028 D10).

Un calcul long : l'administrateur le demande, le worker le fait. L'analyse reprend au dernier
titre lu : elle ne refait jamais ce qui l'est déjà. Chaque analyse mesure aussi ses modèles, langue
par langue, face à la classe majoritaire, et le note dans MLflow.
"""

from collections.abc import Callable
from datetime import datetime
from uuid import UUID, uuid4

import pandas as pd
from sqlalchemy import Engine

from app.domain.sentiment import AnalysedArticle
from app.domain.training_data import NewsTitle, NewsTitleSource, TrainingDataUnavailableError
from app.ml.model_store import ModelStore, TrainingRecord
from app.ml.sentiment_models import (
    FinbertClassifier,
    FrenchClassifier,
    LanguageScores,
    SentimentClassifier,
    evaluate_english,
    evaluate_french,
    read_phrasebank,
)
from app.services.sentiment_repository import SentimentRepository, SentimentRun
from floorlight_audit import Author, record_action
from floorlight_jobs import Job, JobFailedError, JobRepository, ProgressReporter

SENTIMENT_SCORING_KIND = "sentiment_scoring"
ANALYSIS_STARTED = "AI_ANALYSIS_STARTED"
AUDIT_TARGET = "SENTIMENT_ANALYSIS"
ARTICLES_PER_PAGE = 200
DEFAULT_SEED = 20261105
ENGLISH = "en"
FRENCH = "fr"


class SentimentScoringService:
    def __init__(
        self,
        engine: Engine,
        jobs: JobRepository,
        titles: NewsTitleSource,
        store: ModelStore,
        repository: SentimentRepository,
        clock: Callable[[], datetime],
        english: SentimentClassifier | None = None,
        seed: int = DEFAULT_SEED,
    ) -> None:
        self.engine = engine
        self.jobs = jobs
        self.titles = titles
        self.store = store
        self.repository = repository
        self.clock = clock
        self.english = english or FinbertClassifier()
        self.seed = seed

    def enqueue(self, author: Author) -> Job:
        """Une action d'administration : elle entre au journal d'audit."""
        job = self.jobs.enqueue(author.user.user_id, SENTIMENT_SCORING_KIND, {}, self.clock())
        with self.engine.begin() as connection:
            record_action(
                connection, author, ANALYSIS_STARTED, (AUDIT_TARGET, str(job.id)), {"kind": "news"}
            )
        return job

    def _analysed(
        self, page: list[NewsTitle], classifiers: dict[str, SentimentClassifier]
    ) -> list[AnalysedArticle]:
        analysed: list[AnalysedArticle] = []
        for language, classifier in classifiers.items():
            titles = [title for title in page if title.language == language]
            scores = classifier.probabilities([title.title for title in titles])
            analysed.extend(
                AnalysedArticle(
                    article_id=title.id,
                    title=title.title,
                    link=title.link,
                    publisher=title.publisher,
                    published_at=title.published_at,
                    language=language,
                    symbols=title.symbols,
                    scores=score,
                )
                for title, score in zip(titles, scores, strict=True)
            )
        return analysed

    def _score_new_titles(
        self, classifiers: dict[str, SentimentClassifier], progress: ProgressReporter
    ) -> int:
        models = {ENGLISH: FinbertClassifier.code, FRENCH: FrenchClassifier.code}
        after_id = self.repository.last_article_id()
        total = 0
        while True:
            try:
                page = self.titles.articles_after(after_id, ARTICLES_PER_PAGE)
            except TrainingDataUnavailableError as error:
                raise JobFailedError(
                    "Les actualités sont indisponibles pour l'instant : relancez plus tard."
                ) from error
            if not page:
                return total
            analysed = self._analysed(page, classifiers)
            self.repository.save(analysed, models, self.clock())
            total += len(analysed)
            after_id = max(title.id for title in page)
            progress.report(min(40 + total // 25, 90), f"{total} titres analysés")

    def _record(self, scores: list[LanguageScores], articles: int) -> str:
        return self.store.save_measures(
            TrainingRecord(
                run_name=f"Sentiment, {articles} titres",
                params={"seed": str(self.seed), "titres": str(articles)},
                metrics={
                    f"{item.language}.{name}": value
                    for item in scores
                    for name, value in (
                        ("exactitude", item.accuracy),
                        ("f1_macro", item.macro_f1),
                        ("reference", item.baseline_accuracy),
                    )
                },
                tags={
                    "jeu_fr": "financial-phrasebank-fr, traduit automatiquement",
                    "usage": "local, pédagogique, non commercial",
                },
            )
        )

    def run(self, job: Job, progress: ProgressReporter) -> UUID:
        progress.report(5, "Lecture du jeu d'apprentissage")
        table: pd.DataFrame = read_phrasebank()
        progress.report(10, "Mesure du modèle français")
        french_scores = evaluate_french(table, self.seed)
        french = FrenchClassifier(table, self.seed)
        progress.report(20, "Mesure de FinBERT")
        english_scores = evaluate_english(table, self.english, self.seed)
        scores = [english_scores, french_scores]
        progress.report(40, "Analyse des titres")
        articles = self._score_new_titles({ENGLISH: self.english, FRENCH: french}, progress)
        run_id = uuid4()
        mlflow_run_id = self._record(scores, articles)
        with self.engine.begin() as connection:
            self.repository.insert_run(
                connection,
                SentimentRun(run_id, articles, scores, self.seed, mlflow_run_id, self.clock()),
                job.owner_id,
            )
        return run_id
