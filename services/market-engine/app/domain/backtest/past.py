"""Une série vue depuis un jour donné (garde contre le biais d'anticipation, ADR-021).

Le moteur avance un curseur jour après jour. Une règle ne lit une série qu'à travers `PastSeries` :
la valeur du jour même et celles d'avant se lisent, celles d'après lèvent `LookAheadError`. Une
stratégie qui tenterait de lire le futur fait donc échouer le backtest au lieu d'en fausser le
résultat.
"""

from collections.abc import Sequence
from dataclasses import dataclass


class LookAheadError(Exception):
    """Une règle a voulu lire une donnée postérieure au jour de la décision."""


@dataclass(slots=True)
class Cursor:
    """Le jour de la décision : l'indice de la dernière bougie connue."""

    today: int = 0


class PastSeries:
    def __init__(self, values: Sequence[float | None], cursor: Cursor) -> None:
        self._values = values
        self._cursor = cursor

    def on(self, index: int) -> float | None:
        """La valeur du jour `index`, s'il n'est pas après le jour de la décision ; None avant le
        début de la série (indicateur pas encore défini)."""
        if index > self._cursor.today:
            raise LookAheadError(
                f"lecture du jour {index} alors que la décision se prend le jour "
                f"{self._cursor.today}"
            )
        if index < 0:
            return None
        return self._values[index]

    def days_ago(self, count: int) -> float | None:
        """La valeur d'il y a `count` jours (0 = aujourd'hui)."""
        if count < 0:
            raise LookAheadError(f"lecture de {-count} jour(s) dans le futur")
        return self.on(self._cursor.today - count)
