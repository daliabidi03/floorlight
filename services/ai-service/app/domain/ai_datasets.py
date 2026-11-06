"""Les données des modèles d'IA (ADM-04, ADR-028 D14) : ce que chaque jeu est et ce qu'il nourrit.

Un administrateur n'ajoute pas de jeu depuis l'écran : un nouveau jeu entre par `libs/datasets`,
avec sa source et sa licence. Seul le sentiment des actualités peut être écarté des prochains
entraînements : sans historique, ou sans les modèles de sentiment, plus rien ne tournerait.
"""

from dataclasses import dataclass
from datetime import date, datetime
from enum import StrEnum

MIN_REASON_LENGTH = 10


class DatasetCode(StrEnum):
    MARKET_HISTORY = "market-history"
    NEWS_SENTIMENT = "news-sentiment"
    PHRASEBANK_FR = "phrasebank-fr"
    FINBERT = "finbert"


class DatasetState(StrEnum):
    READY = "READY"
    TO_CHECK = "TO_CHECK"
    UNAVAILABLE = "UNAVAILABLE"
    EXCLUDED = "EXCLUDED"


@dataclass(frozen=True)
class DatasetDefinition:
    """Ce qui ne change pas d'un jour à l'autre : le rôle du jeu."""

    code: DatasetCode
    name: str
    kind: str
    purpose: str
    transformation: str
    used_by: tuple[str, ...]
    rows_unit: str | None
    can_be_excluded: bool


@dataclass(frozen=True)
class DatasetSource:
    name: str
    url: str | None
    licence: str
    retrieved_at: datetime | None
    rows: int | None
    first_day: date | None
    last_day: date | None
    is_synthetic: bool = False


@dataclass(frozen=True)
class DatasetFacts:
    """Ce qui se mesure maintenant. `notes` : ce qu'un administrateur doit vérifier."""

    sources: list[DatasetSource]
    rows: int | None
    first_day: date | None
    last_day: date | None
    updated_at: datetime | None
    fingerprint: str | None
    notes: list[str]
    is_available: bool = True


@dataclass(frozen=True)
class DatasetSetting:
    is_used: bool
    reason: str
    updated_at: datetime


@dataclass(frozen=True)
class AiDataset:
    definition: DatasetDefinition
    facts: DatasetFacts
    setting: DatasetSetting | None
    state: DatasetState


DEFINITIONS = (
    DatasetDefinition(
        code=DatasetCode.MARKET_HISTORY,
        name="Historique quotidien des marchés",
        kind="Cours",
        purpose="Clôtures et volumes de chaque séance, pour apprendre et pour évaluer.",
        transformation=(
            "Séances lues dans market-engine, jamais modifiées. Chaque modèle garde les sources "
            "de ses journées, et une journée synthétique reste marquée comme telle."
        ),
        used_by=(
            "Prédiction de tendance",
            "Score des actifs",
            "Régimes et anomalies",
            "Recommandations de portefeuille",
            "Agent de trading",
        ),
        rows_unit="séances",
        can_be_excluded=False,
    ),
    DatasetDefinition(
        code=DatasetCode.NEWS_SENTIMENT,
        name="Sentiment des actualités",
        kind="Actualités",
        purpose="Le ton de chaque titre, agrégé par actif et par jour.",
        transformation=(
            "Titre, source, date, lien et scores seulement, jamais le texte de l'article. Le "
            "sentiment d'une séance ne lit que les titres parus avant elle."
        ),
        used_by=("Prédiction de tendance (avec sentiment)", "Agent de trading"),
        rows_unit="titres",
        can_be_excluded=True,
    ),
    DatasetDefinition(
        code=DatasetCode.PHRASEBANK_FR,
        name="Financial PhraseBank en français",
        kind="Phrases étiquetées",
        purpose="Apprendre à lire le ton d'un titre français.",
        transformation=(
            "Traduit de l'anglais par traduction automatique (Helsinki-NLP/opus-mt-en-fr). Les "
            "étiquettes d'origine ne changent pas, et le jeu n'est jamais mélangé au jeu original."
        ),
        used_by=("Sentiment des titres français",),
        rows_unit="phrases",
        can_be_excluded=False,
    ),
    DatasetDefinition(
        code=DatasetCode.FINBERT,
        name="FinBERT",
        kind="Poids pré-entraînés",
        purpose="Lire le ton d'un titre anglais, sans entraînement sur la plateforme.",
        transformation="Poids utilisés tels quels, à une révision figée.",
        used_by=("Sentiment des titres anglais",),
        rows_unit=None,
        can_be_excluded=False,
    ),
)


def definition_of(code: str) -> DatasetDefinition | None:
    return next((item for item in DEFINITIONS if item.code == code), None)


def state_of(facts: DatasetFacts, setting: DatasetSetting | None) -> DatasetState:
    """Une décision de l'administrateur prime ; un jeu illisible passe avant une simple note."""
    if setting is not None and not setting.is_used:
        return DatasetState.EXCLUDED
    if not facts.is_available:
        return DatasetState.UNAVAILABLE
    return DatasetState.TO_CHECK if facts.notes else DatasetState.READY
