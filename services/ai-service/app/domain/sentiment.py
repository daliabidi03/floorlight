"""Sentiment des actualités et thèmes en hausse (IA-SNT-01, IA-SNT-02, F-AI-11, F-AI-12).

Le score d'un titre va de -1 (négatif) à +1 (positif) : probabilité positive moins probabilité
négative. Le score d'un actif un jour donné est la moyenne de ses titres de ce jour.
"""

import re
import unicodedata
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timedelta

POSITIVE = "positive"
NEUTRAL = "neutral"
NEGATIVE = "negative"
LABELS = (POSITIVE, NEUTRAL, NEGATIVE)

# Une semaine de calendrier : un jour à un seul titre ne fait pas la courbe (F-AI-11)
ROLLING_DAYS = 7
MIN_WORD_LENGTH = 4
# Un thème doit revenir au moins trois fois : deux titres ne font pas une tendance
MIN_RECENT_ARTICLES = 3
# Lissage : un mot absent de la période passée ne donne pas un rapport infini
SMOOTHING = 1.0
THEMES_SHOWN = 8

STOP_WORDS = frozenset(
    (
        "about",
        "after",
        "again",
        "alors",
        "also",
        "amid",
        "among",
        "another",
        "après",
        "around",
        "aussi",
        "autre",
        "autres",
        "avant",
        "avec",
        "avoir",
        "because",
        "been",
        "before",
        "being",
        "between",
        "both",
        "cette",
        "ceux",
        "chez",
        "comme",
        "contre",
        "could",
        "dans",
        "depuis",
        "deux",
        "does",
        "dont",
        "down",
        "during",
        "each",
        "elle",
        "elles",
        "encore",
        "entre",
        "even",
        "fait",
        "first",
        "font",
        "from",
        "have",
        "into",
        "just",
        "last",
        "leur",
        "leurs",
        "like",
        "made",
        "mais",
        "make",
        "many",
        "moins",
        "more",
        "most",
        "much",
        "must",
        "même",
        "near",
        "news",
        "next",
        "nous",
        "only",
        "other",
        "over",
        "plus",
        "pour",
        "quand",
        "quel",
        "quelle",
        "said",
        "sans",
        "says",
        "selon",
        "sera",
        "show",
        "some",
        "sont",
        "sous",
        "still",
        "such",
        "than",
        "that",
        "their",
        "them",
        "then",
        "there",
        "these",
        "they",
        "this",
        "those",
        "through",
        "tous",
        "tout",
        "toute",
        "toutes",
        "très",
        "under",
        "until",
        "vers",
        "very",
        "votre",
        "were",
        "what",
        "when",
        "where",
        "which",
        "while",
        "will",
        "with",
        "would",
        "year",
        "years",
        "your",
        "êtes",
        "être",
    )
)


@dataclass(frozen=True)
class SentimentScores:
    positive: float
    neutral: float
    negative: float

    @property
    def score(self) -> float:
        return self.positive - self.negative

    @property
    def label(self) -> str:
        return max(
            ((POSITIVE, self.positive), (NEUTRAL, self.neutral), (NEGATIVE, self.negative)),
            key=lambda item: item[1],
        )[0]


@dataclass(frozen=True)
class AnalysedArticle:
    article_id: int
    title: str
    link: str
    publisher: str
    published_at: datetime
    language: str
    symbols: tuple[str, ...]
    scores: SentimentScores


@dataclass(frozen=True)
class DailySentiment:
    day: date
    score: float
    articles: int
    positive: int
    neutral: int
    negative: int


@dataclass(frozen=True)
class RisingTheme:
    word: str
    recent_articles: int
    previous_articles: int
    # Fréquence récente rapportée à la fréquence passée, lissée
    lift: float
    mean_score: float


def _plain(text: str) -> str:
    decomposed = unicodedata.normalize("NFD", text.lower())
    return "".join(char for char in decomposed if unicodedata.category(char) != "Mn")


STOP_WORDS_PLAIN = frozenset(_plain(word) for word in STOP_WORDS)


def title_words(title: str) -> set[str]:
    """Les mots porteurs d'un titre, sans casse ni accents, chacun compté une fois."""
    words = re.findall(r"[a-z][a-z'-]+", _plain(title))
    return {
        word
        for word in (item.split("'")[-1] for item in words)
        if len(word) >= MIN_WORD_LENGTH and word not in STOP_WORDS_PLAIN
    }


def rolling_scores(days: list[DailySentiment]) -> list[float]:
    """La moyenne glissante de chaque jour, pondérée par le nombre de titres (F-AI-11)."""
    window = timedelta(days=ROLLING_DAYS)
    scores = []
    for current in days:
        kept = [day for day in days if current.day - window < day.day <= current.day]
        total = sum(day.score * day.articles for day in kept)
        articles = sum(day.articles for day in kept)
        scores.append(max(-1.0, min(1.0, total / articles)))
    return scores


def sentiment_before(days: list[DailySentiment], session: date, min_articles: int = 1) -> float:
    """Le sentiment connu à l'ouverture d'une séance : les 7 jours d'avant (F-AI-13).

    Le jour même est exclu : un titre paru après la clôture lirait l'avenir. Avec moins de
    `min_articles` titres, 0 (neutre).
    """
    first = session - timedelta(days=ROLLING_DAYS)
    kept = [day for day in days if first <= day.day < session]
    articles = sum(day.articles for day in kept)
    if articles < max(min_articles, 1):
        return 0.0
    total = sum(day.score * day.articles for day in kept)
    return max(-1.0, min(1.0, total / articles))


def rising_themes(
    recent: list[tuple[str, float]], previous: list[str], limit: int = THEMES_SHOWN
) -> list[RisingTheme]:
    """Les mots dont la fréquence monte entre la période passée et la période récente (F-AI-12).

    `recent` : (titre, score) ; `previous` : les titres de la période d'avant, plus longue.
    """
    # Chaque titre est découpé une seule fois : l'endpoint répond sur des milliers de titres
    scores_by_word: defaultdict[str, list[float]] = defaultdict(list)
    for title, score in recent:
        for word in title_words(title):
            scores_by_word[word].append(score)
    previous_counts: Counter[str] = Counter()
    for title in previous:
        previous_counts.update(title_words(title))
    recent_total = max(len(recent), 1)
    previous_total = max(len(previous), 1)
    themes = []
    for word, scores in scores_by_word.items():
        count = len(scores)
        if count < MIN_RECENT_ARTICLES:
            continue
        before = previous_counts[word]
        lift = ((count + SMOOTHING) / recent_total) / ((before + SMOOTHING) / previous_total)
        themes.append(RisingTheme(word, count, before, lift, sum(scores) / count))
    themes.sort(key=lambda theme: (-theme.lift, theme.word))
    return themes[:limit]
