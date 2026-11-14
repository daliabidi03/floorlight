"""Route interne `POST /internal/v1/embeddings` : les vecteurs de sens des textes de Dali (ADR-078).

Appelée par core-api seul, avec le jeton de service ; jamais routée par le gateway.
"""

from fastapi import APIRouter, Request

from app.ml.text_embeddings import DIMENSIONS, E5_MODEL, E5_REVISION, TextEmbedder
from app.schemas.embeddings import EmbeddingRequest, EmbeddingResponse

router = APIRouter(tags=["Interne"])


@router.post("/embeddings", response_model=EmbeddingResponse)
def embed_texts(body: EmbeddingRequest, request: Request) -> EmbeddingResponse:
    embedder: TextEmbedder = request.app.state.text_embedder
    return EmbeddingResponse(
        model=E5_MODEL,
        revision=E5_REVISION,
        dimensions=DIMENSIONS,
        vectors=embedder.vectors(body.texts, body.purpose),
    )
