"""Fichier de battement de cœur du worker des calculs longs (risk-jobs).

Le worker touche son fichier à chaque tour de boucle et à chaque étape d'un calcul. La
vérification de santé du conteneur (`docker-compose.yml`) regarde seulement si le fichier a été
touché récemment (`find -newermt`) : une milliseconde de processeur, sans lancer Python
(NFR-01, ADR-004 §4 ter).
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
