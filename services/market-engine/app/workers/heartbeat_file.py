"""Fichier de battement de cœur d'un processus de fond (market-feed, news-feed).

Le processus touche son fichier juste après avoir écrit son battement de cœur dans Redis. La
vérification de santé du conteneur (`docker-compose.yml`) regarde seulement si le fichier a été
touché récemment (`find -newermt`) : une milliseconde de processeur, contre plus de 400 ms pour un
module Python qui relisait Redis. Sur la machine de CI (2 processeurs pour toute la plateforme),
ces pics réguliers retardaient les requêtes en cours (NFR-01, ADR-004 §4 ter).
"""

import logging
from pathlib import Path

_logger = logging.getLogger(__name__)


def beat(heartbeat_file: Path | None) -> None:
    """Touche le fichier, s'il est configuré. Un échec rend le conteneur « en mauvaise santé »."""
    if heartbeat_file is None:
        return
    try:
        heartbeat_file.touch()
    except OSError:
        _logger.warning(
            "fichier de battement de cœur non touché", extra={"path": str(heartbeat_file)}
        )
