"""Vecteurs de sens des textes de Dali (ADR-078 D2) : multilingual-e5-small, sur le processeur.

Le modèle est téléchargé une fois au premier usage dans le volume des modèles (`HF_HOME`), à une
révision figée, puis gardé en mémoire. Il ne garde rien des textes : core-api conserve les vecteurs
des passages et compare lui-même.

Le modèle e5 attend un préfixe : « query: » pour une question, « passage: » pour un texte cherché.
Les vecteurs rendus sont normalisés (longueur 1) : leur produit scalaire est leur cosinus.
"""

import math
from enum import StrEnum
from typing import Protocol

E5_MODEL = "intfloat/multilingual-e5-small"
E5_REVISION = "614241f622f53c4eeff9890bdc4f31cfecc418b3"
DIMENSIONS = 384
# 512 sous-mots au plus pour e5 ; un passage de Dali en compte moins de 300
MAX_TOKENS = 512
BATCH_SIZE = 16


class TextPurpose(StrEnum):
    QUERY = "query"
    PASSAGE = "passage"


class TextEmbedder(Protocol):
    def vectors(self, texts: list[str], purpose: TextPurpose) -> list[list[float]]: ...


def prefixed(texts: list[str], purpose: TextPurpose) -> list[str]:
    """Le préfixe qu'attend e5 devant chaque texte (« query: … », « passage: … »)."""
    return [f"{purpose.value}: {text.strip()}" for text in texts]


def normalized(vector: list[float]) -> list[float]:
    """Le vecteur ramené à la longueur 1 ; un vecteur nul reste nul."""
    length = math.sqrt(sum(value * value for value in vector))
    return [value / length for value in vector] if length > 0 else vector


class E5Embedder:
    """multilingual-e5-small : moyenne des sous-mots pondérée par le masque d'attention."""

    def __init__(self) -> None:
        self._model: tuple[object, object] | None = None

    def _loaded(self) -> tuple[object, object]:
        if self._model is None:
            from transformers import AutoModel, AutoTokenizer

            tokenizer = AutoTokenizer.from_pretrained(E5_MODEL, revision=E5_REVISION)
            model = AutoModel.from_pretrained(E5_MODEL, revision=E5_REVISION)
            model.eval()
            self._model = (tokenizer, model)
        return self._model

    def vectors(self, texts: list[str], purpose: TextPurpose) -> list[list[float]]:
        import torch

        tokenizer, model = self._loaded()
        inputs = prefixed(texts, purpose)
        results: list[list[float]] = []
        for start in range(0, len(inputs), BATCH_SIZE):
            batch = tokenizer(  # type: ignore[operator]
                inputs[start : start + BATCH_SIZE],
                max_length=MAX_TOKENS,
                padding=True,
                truncation=True,
                return_tensors="pt",
            )
            with torch.inference_mode():
                hidden = model(**batch).last_hidden_state  # type: ignore[operator]
            mask = batch["attention_mask"].unsqueeze(-1).to(hidden.dtype)
            mean = (hidden * mask).sum(dim=1) / mask.sum(dim=1).clamp(min=1e-9)
            results.extend(normalized(row) for row in mean.tolist())
        return results
