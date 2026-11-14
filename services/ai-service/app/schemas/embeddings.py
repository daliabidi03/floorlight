"""Contrat interne des vecteurs de sens (ADR-078 D2), appelé par core-api seul."""

from pydantic import BaseModel, Field

from app.ml.text_embeddings import TextPurpose

# Un lot de passages au démarrage de core-api ; une question seule ensuite
MAX_TEXTS = 64
# Un passage de Dali est coupé à 1 500 caractères par core-api ; marge pour le titre
MAX_TEXT_LENGTH = 2_000


class EmbeddingRequest(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=MAX_TEXTS)
    purpose: TextPurpose

    model_config = {"str_max_length": MAX_TEXT_LENGTH}


class EmbeddingResponse(BaseModel):
    model: str
    revision: str
    dimensions: int
    vectors: list[list[float]]
