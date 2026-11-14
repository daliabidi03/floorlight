"""Vecteurs de sens de Dali (ADR-078 D2) : la route interne et ce qui se calcule sans le modèle."""

import math

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.ml.text_embeddings import (
    DIMENSIONS,
    E5_MODEL,
    E5_REVISION,
    TextPurpose,
    normalized,
    prefixed,
)

SERVICE_TOKEN = "jeton-de-service-des-tests"  # noqa: S105 : jeton jetable des tests
ROUTE = "/internal/v1/embeddings"


class RecordingEmbedder:
    """Un faux modèle : un vecteur par texte, et ce qu'il a reçu."""

    def __init__(self) -> None:
        self.calls: list[tuple[list[str], TextPurpose]] = []

    def vectors(self, texts: list[str], purpose: TextPurpose) -> list[list[float]]:
        self.calls.append((texts, purpose))
        return [[1.0] + [0.0] * (DIMENSIONS - 1) for _ in texts]


def service_client(app: FastAPI, embedder: RecordingEmbedder) -> TestClient:
    app.state.settings = app.state.settings.model_copy(update={"internal_api_token": SERVICE_TOKEN})
    app.state.text_embedder = embedder
    return TestClient(app, headers={"Authorization": f"Bearer {SERVICE_TOKEN}"})


def test_e5_expects_a_prefix_before_each_text() -> None:
    assert prefixed(["  c'est quoi la VaR "], TextPurpose.QUERY) == ["query: c'est quoi la VaR"]
    assert prefixed(["VaR — perte"], TextPurpose.PASSAGE) == ["passage: VaR — perte"]


def test_vectors_are_brought_to_length_one_so_their_dot_product_is_their_cosine() -> None:
    # (3, 4) a pour longueur 5 : (0,6 ; 0,8), calculé à la main
    assert normalized([3.0, 4.0]) == [0.6, 0.8]
    assert math.isclose(sum(value * value for value in normalized([1.0, 2.0, 2.0])), 1.0)
    assert normalized([0.0, 0.0]) == [0.0, 0.0]


def test_the_route_returns_one_vector_per_text_with_the_model_and_its_revision(
    app: FastAPI,
) -> None:
    embedder = RecordingEmbedder()
    client = service_client(app, embedder)

    response = client.post(ROUTE, json={"texts": ["VaR", "spread"], "purpose": "passage"})

    assert response.status_code == 200
    body = response.json()
    assert (body["model"], body["revision"], body["dimensions"]) == (
        E5_MODEL,
        E5_REVISION,
        DIMENSIONS,
    )
    assert len(body["vectors"]) == 2
    assert embedder.calls == [(["VaR", "spread"], TextPurpose.PASSAGE)]


def test_an_empty_batch_or_an_unknown_purpose_is_refused(app: FastAPI) -> None:
    client = service_client(app, RecordingEmbedder())

    assert client.post(ROUTE, json={"texts": [], "purpose": "query"}).status_code == 400
    assert client.post(ROUTE, json={"texts": ["x"], "purpose": "autre"}).status_code == 400
    assert client.post(ROUTE, json={"texts": ["x" * 2_001], "purpose": "query"}).status_code == 400
