"""« Données IA » (ADM-04, ADR-028 D14) : chaque jeu, mesuré au moment où on le regarde."""

import hashlib
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path
from typing import Protocol, runtime_checkable

import pandas as pd
from sqlalchemy import Engine

from app.domain.ai_datasets import (
    DEFINITIONS,
    AiDataset,
    DatasetCode,
    DatasetDefinition,
    DatasetFacts,
    DatasetSource,
    definition_of,
    state_of,
)
from app.domain.training_data import TrainingDataUnavailableError
from app.ml.sentiment_models import FINBERT_MODEL, FINBERT_REVISION, PHRASEBANK_FILE
from app.services.dataset_settings_repository import DatasetSettingsRepository
from app.services.errors import NotFoundError, ServiceError
from app.services.sentiment_repository import SentimentRepository
from floorlight_audit import Author, record_action

DATASET_USED = "AI_DATASET_USED"
DATASET_EXCLUDED = "AI_DATASET_EXCLUDED"
NARROW_NO_BREAK_SPACE = "\u202f"
PHRASEBANK_LICENCE = "CC BY-NC-SA 3.0, usage non commercial, attribution, partage à l'identique"
PHRASEBANK_NAME = "Financial PhraseBank v1.0 (Malo et al., 2013), traduit"
PHRASEBANK_URL = "https://huggingface.co/datasets/takala/financial_phrasebank"
PHRASEBANK_TRANSLATED_ON = datetime(2026, 11, 5, tzinfo=UTC)
FINBERT_LICENCE = "CC BY-NC-SA 4.0, usage non commercial"
FINBERT_NAME = "FinBERT (ProsusAI)"
FINBERT_URL = f"https://huggingface.co/{FINBERT_MODEL}"
REVIEW_FILE = PHRASEBANK_FILE.with_name("relecture-traduction.csv")


class DatasetNotFoundError(NotFoundError):
    def __init__(self, code: str) -> None:
        super().__init__("DATASET_NOT_FOUND", f"Jeu de données inconnu : {code}.")


class DatasetRequiredError(ServiceError):
    status = 409
    title = "Jeu indispensable"

    def __init__(self, name: str) -> None:
        super().__init__(
            "DATASET_REQUIRED", f"{name} est indispensable : sans lui, un modèle ne tourne plus."
        )


@runtime_checkable
class HistoryCoverageSource(Protocol):
    def coverage(self) -> list[DatasetSource]: ...


def _grouped(count: int) -> str:
    """« 105 840 » : l'espace fine insécable du format fr-FR."""
    return f"{count:_}".replace("_", NARROW_NO_BREAK_SPACE)


def _fingerprint_of(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def history_facts(history: HistoryCoverageSource) -> DatasetFacts:
    """Un service qui ne répond pas ne rend pas l'écran illisible : l'état le dit."""
    try:
        sources = history.coverage()
    except TrainingDataUnavailableError:
        sources = None
    if not sources:
        return DatasetFacts([], None, None, None, None, None, [], is_available=False)
    synthetic = [source for source in sources if source.is_synthetic]
    notes = (
        [
            f"{_grouped(sum(source.rows or 0 for source in synthetic))} séances sont "
            "synthétiques : chaque modèle les marque comme telles."
        ]
        if synthetic
        else []
    )
    days = [source.first_day for source in sources if source.first_day is not None]
    last_days = [source.last_day for source in sources if source.last_day is not None]
    updates = [source.retrieved_at for source in sources if source.retrieved_at is not None]
    return DatasetFacts(
        sources=sources,
        rows=sum(source.rows or 0 for source in sources),
        first_day=min(days, default=None),
        last_day=max(last_days, default=None),
        updated_at=max(updates, default=None),
        fingerprint=None,
        notes=notes,
    )


def news_facts(sentiments: SentimentRepository) -> DatasetFacts:
    coverage = sentiments.coverage()
    if coverage is None:
        return DatasetFacts([], 0, None, None, None, None, [], is_available=False)
    run = sentiments.latest_run()
    sources = [
        DatasetSource(
            name=publisher,
            url=None,
            licence="Titre, date et lien cités ; le texte n'est pas gardé",
            retrieved_at=None,
            rows=titles,
            first_day=None,
            last_day=None,
        )
        for publisher, titles in coverage.publishers
    ]
    return DatasetFacts(
        sources=sources,
        rows=coverage.titles,
        first_day=coverage.first_day,
        last_day=coverage.last_day,
        updated_at=None if run is None else run.finished_at,
        fingerprint=None,
        notes=[],
    )


@lru_cache(maxsize=1)
def phrasebank_facts() -> DatasetFacts:
    """Le fichier fait partie de l'image : il ne change pas tant que le service tourne."""
    reviews = pd.read_csv(REVIEW_FILE)
    reviewed = int(reviews["verdict"].notna().sum())
    source = DatasetSource(
        name=PHRASEBANK_NAME,
        url=PHRASEBANK_URL,
        licence=PHRASEBANK_LICENCE,
        retrieved_at=PHRASEBANK_TRANSLATED_ON,
        rows=len(pd.read_csv(PHRASEBANK_FILE)),
        first_day=None,
        last_day=None,
    )
    notes = (
        [f"Relecture humaine à faire : {reviewed} phrases relues sur {len(reviews)}."]
        if reviewed < len(reviews)
        else []
    )
    return DatasetFacts(
        sources=[source],
        rows=source.rows,
        first_day=None,
        last_day=None,
        updated_at=PHRASEBANK_TRANSLATED_ON,
        fingerprint=_fingerprint_of(PHRASEBANK_FILE),
        notes=notes,
    )


def finbert_facts() -> DatasetFacts:
    source = DatasetSource(FINBERT_NAME, FINBERT_URL, FINBERT_LICENCE, None, None, None, None)
    return DatasetFacts([source], None, None, None, None, FINBERT_REVISION, [])


class AiDataService:
    def __init__(
        self,
        engine: Engine,
        history: HistoryCoverageSource,
        sentiments: SentimentRepository,
        settings: DatasetSettingsRepository,
    ) -> None:
        self.engine = engine
        self.history = history
        self.sentiments = sentiments
        self.settings = settings

    def _facts_of(self, code: DatasetCode) -> DatasetFacts:
        match code:
            case DatasetCode.MARKET_HISTORY:
                return history_facts(self.history)
            case DatasetCode.NEWS_SENTIMENT:
                return news_facts(self.sentiments)
            case DatasetCode.PHRASEBANK_FR:
                return phrasebank_facts()
            case DatasetCode.FINBERT:
                return finbert_facts()

    def _dataset_of(self, definition: DatasetDefinition) -> AiDataset:
        facts = self._facts_of(definition.code)
        setting = self.settings.all().get(definition.code)
        return AiDataset(definition, facts, setting, state_of(facts, setting))

    def datasets(self) -> list[AiDataset]:
        return [self._dataset_of(definition) for definition in DEFINITIONS]

    def set_usage(self, author: Author, code: str, is_used: bool, reason: str) -> AiDataset:
        """Valable pour les prochains entraînements : un modèle déjà appris ne change pas."""
        definition = definition_of(code)
        if definition is None:
            raise DatasetNotFoundError(code)
        if not definition.can_be_excluded:
            raise DatasetRequiredError(definition.name)
        with self.engine.begin() as connection:
            self.settings.save(
                connection, definition.code, is_used, reason, author.user.user_id, author.now
            )
            record_action(
                connection,
                author,
                DATASET_USED if is_used else DATASET_EXCLUDED,
                ("AI_DATASET", definition.code),
                {"reason": reason},
            )
        return self._dataset_of(definition)
