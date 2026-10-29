"""Fichier de battement de cœur des processus de fond, lu par la vérification de santé (NFR-01)."""

import os
import time
from pathlib import Path

from app.workers.heartbeat_file import beat


def test_a_beat_creates_then_refreshes_the_file(tmp_path: Path) -> None:
    heartbeat_file = tmp_path / "feed.heartbeat"
    beat(heartbeat_file)
    assert heartbeat_file.exists()
    old = time.time() - 120
    os.utime(heartbeat_file, (old, old))

    beat(heartbeat_file)

    assert heartbeat_file.stat().st_mtime > old + 100


def test_without_a_configured_file_nothing_is_written(tmp_path: Path) -> None:
    beat(None)
    assert list(tmp_path.iterdir()) == []


def test_a_beat_that_cannot_write_only_leaves_the_container_unhealthy(tmp_path: Path) -> None:
    beat(tmp_path / "absent" / "feed.heartbeat")
    assert not (tmp_path / "absent").exists()
