"""Pourquoi un titre a ce score (XAI-00, ADR-028 D15) : le poids de chacun de ses mots."""

from dataclasses import dataclass
from string import punctuation

EXPLANATION_METHOD = (
    "SHAP sur les mots du titre : chaque mot est retiré puis remis, et le score du modèle est "
    "relu ; LIME contrôle le mot principal."
)
# Sous ce poids, un mot ne pousse le score ni d'un côté ni de l'autre
MIN_WORD_EFFECT = 0.01
EXTRA_PUNCTUATION = "\u00ab\u00bb\u2026\u2019\u201c\u201d"


@dataclass(frozen=True)
class WordEffect:
    position: int
    word: str
    contribution: float


@dataclass(frozen=True)
class TitleExplanation:
    """Le score sans aucun mot, plus l'effet de chaque mot, donne le score du titre."""

    base_score: float
    score: float
    words: list[WordEffect]
    # Poids de LIME, à la position du mot qu'il désigne
    lime_weights: dict[int, float]


def bare_word(word: str) -> str:
    """Le mot sans sa ponctuation ni ses majuscules, pour le retrouver dans la liste de LIME."""
    return word.strip(punctuation + EXTRA_PUNCTUATION).lower()


def title_sentence(words: list[WordEffect]) -> str:
    """L'explication en français simple : le mot le plus positif, puis le plus négatif."""
    best = max(words, key=lambda item: item.contribution)
    worst = min(words, key=lambda item: item.contribution)
    parts = []
    if best.contribution >= MIN_WORD_EFFECT:
        parts.append(f"« {bare_word(best.word)} » tire le score vers le positif")
    if worst.contribution <= -MIN_WORD_EFFECT:
        parts.append(f"« {bare_word(worst.word)} » le tire vers le négatif")
    if not parts:
        return "Aucun mot ne se détache : le titre reste neutre pour le modèle."
    return f"{' ; '.join(parts).capitalize()}."
