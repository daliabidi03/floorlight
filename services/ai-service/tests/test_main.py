from typing import Any

import pytest
import uvicorn

from app import __main__ as entry_point
from app.core.config import Settings

UNUSED_DATABASE_URL = "postgresql+psycopg://test@localhost/unused"


def test_the_server_keeps_idle_connections_longer_than_the_gateway(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Le gateway jette ses connexions inactives au bout de 10 s : uvicorn doit les garder plus
    # longtemps, sinon une requête peut partir sur une connexion qu'il ferme (500, 28/10/2026).
    gateway_max_idle_seconds = 10
    received: dict[str, Any] = {}
    monkeypatch.setattr(
        entry_point, "get_settings", lambda: Settings(DATABASE_URL=UNUSED_DATABASE_URL)
    )
    monkeypatch.setattr(uvicorn, "run", lambda *_, **options: received.update(options))

    entry_point.main()

    assert received["timeout_keep_alive"] == entry_point.KEEP_ALIVE_SECONDS
    assert gateway_max_idle_seconds < entry_point.KEEP_ALIVE_SECONDS
