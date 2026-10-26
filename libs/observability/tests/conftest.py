import io
import logging
from collections.abc import Iterator

import pytest
from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient

from floorlight_observability import JsonFormatter, current_correlation_id, instrument_app

SERVICE_NAME = "service-de-test"


@pytest.fixture
def instrumented_app() -> FastAPI:
    app = FastAPI()
    instrument_app(app)

    @app.get("/api/v1/items/{item_id}")
    def read_item(item_id: int) -> dict[str, int | str | None]:
        logging.getLogger("test.items").info("lecture d'un article", extra={"itemId": item_id})
        return {"itemId": item_id, "correlationId": current_correlation_id()}

    @app.get("/api/v1/test/health")
    def health() -> dict[str, str]:
        return {"status": "UP"}

    # Comme dans les services : un routeur inclus qui porte lui-même son préfixe.
    catalog = APIRouter(prefix="/api/v1/catalog")

    @catalog.get("/products/{product_id}")
    def read_product(product_id: int) -> dict[str, int]:
        return {"productId": product_id}

    app.include_router(catalog)
    return app


@pytest.fixture
def client(instrumented_app: FastAPI) -> TestClient:
    return TestClient(instrumented_app)


@pytest.fixture
def captured_logs() -> Iterator[io.StringIO]:
    """Capture tout ce qui est journalisé, formaté en JSON comme en production."""
    stream = io.StringIO()
    handler = logging.StreamHandler(stream)
    handler.setFormatter(JsonFormatter(SERVICE_NAME))
    root = logging.getLogger()
    previous_level = root.level
    root.addHandler(handler)
    root.setLevel(logging.INFO)
    yield stream
    root.removeHandler(handler)
    root.setLevel(previous_level)
